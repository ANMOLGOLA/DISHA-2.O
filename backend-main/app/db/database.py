"""SQLite database initialization and state helpers for DISHA."""

from contextlib import contextmanager
import json
from pathlib import Path
import sqlite3
from typing import Any, Dict, Iterator, Optional, Tuple

from app.core.constants import CORRIDOR_ID, CORRIDOR_NAME, DataMode
from app.schemas.common import utc_now_iso

_CORRIDOR_CACHE: Optional[Tuple[str, int, Dict[str, Any]]] = None


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS app_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS places (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    corridor_order INTEGER NOT NULL,
    data_source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS segments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    from_place_id TEXT NOT NULL,
    to_place_id TEXT NOT NULL,
    distance_km REAL NOT NULL,
    base_eta_min REAL NOT NULL,
    current_eta_min REAL NOT NULL,
    risk_score REAL NOT NULL,
    risk_level TEXT NOT NULL,
    status TEXT NOT NULL,
    geometry_json TEXT NOT NULL,
    geometry_source TEXT NOT NULL,
    data_source TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS disruptions (
    id TEXT PRIMARY KEY,
    segment_id TEXT NOT NULL,
    disruption_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    risk_delta REAL NOT NULL,
    speed_factor REAL NOT NULL,
    blocked INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    data_source TEXT NOT NULL,
    started_at TEXT NOT NULL,
    cleared_at TEXT
);

CREATE TABLE IF NOT EXISTS fleet_vehicles (
    id TEXT PRIMARY KEY,
    callsign TEXT NOT NULL,
    vehicle_type TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    heading_deg REAL NOT NULL,
    speed_kmh REAL NOT NULL,
    current_segment_id TEXT,
    assigned_route_id TEXT,
    status TEXT NOT NULL,
    eta_min REAL NOT NULL,
    delay_min REAL NOT NULL,
    data_source TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    segment_id TEXT,
    disruption_id TEXT,
    data_source TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    acknowledged INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('driver', 'admin')),
    assigned_vehicle_id TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti TEXT PRIMARY KEY,
    expires_at TEXT NOT NULL,
    revoked_at TEXT NOT NULL
);
"""


@contextmanager
def get_connection(db_path: str) -> Iterator[sqlite3.Connection]:
    """Open a configured SQLite connection and commit/close on exit."""
    if db_path != ":memory:":
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: str, default_mode: DataMode = "simulated") -> None:
    """Create SQLite schema tables and seed default application state if absent."""
    now = utc_now_iso()
    with get_connection(db_path) as conn:
        if db_path != ":memory:":
            conn.execute("PRAGMA journal_mode = WAL;")
        conn.executescript(SCHEMA_SQL)
        # Ensure metadata_json exists on fleet_vehicles if upgrading an older DB file
        cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(fleet_vehicles);").fetchall()
        }
        if "metadata_json" not in cols:
            conn.execute(
                "ALTER TABLE fleet_vehicles ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}';"
            )
        defaults = {
            "data_mode": default_mode,
            "corridor_id": CORRIDOR_ID,
            "corridor_name": CORRIDOR_NAME,
            "schema_version": "1",
        }
        for key, value in defaults.items():
            conn.execute(
                """
                INSERT INTO app_state (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO NOTHING;
                """,
                (key, value, now),
            )


def check_db_ready(db_path: str) -> bool:
    """Verify the SQLite database is reachable and initialized."""
    try:
        with get_connection(db_path) as conn:
            row = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name='app_state';"
            ).fetchone()
            return row is not None
    except sqlite3.Error:
        return False


def get_data_mode(db_path: str, fallback: DataMode = "simulated") -> DataMode:
    """Read the persisted data mode from SQLite."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT value FROM app_state WHERE key = 'data_mode';"
        ).fetchone()
        if row and row["value"] in ("simulated", "cached", "live"):
            return row["value"]
        return fallback


def set_data_mode(db_path: str, mode: DataMode) -> str:
    """Persist the active data mode to SQLite and return update timestamp."""
    now = utc_now_iso()
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO app_state (key, value, updated_at)
            VALUES ('data_mode', ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = excluded.updated_at;
            """,
            (mode, now),
        )
    return now


DEFAULT_CORRIDOR_CACHE_PATH = (
    Path(__file__).resolve().parents[1] / "data" / "nh6_corridor.json"
)


def load_corridor_cache_payload(cache_path: Optional[Path] = None) -> Dict[str, Any]:
    """Load and mtime-cache the parsed NH-6 corridor dataset from disk."""
    global _CORRIDOR_CACHE
    source_path = cache_path or DEFAULT_CORRIDOR_CACHE_PATH
    if not source_path.exists():
        raise FileNotFoundError(
            f"Cached corridor dataset not found at {source_path}. "
            "Run 'python scripts/build_graph.py' to fetch and verify NH-6 road geometry."
        )
    resolved = str(source_path.resolve())
    mtime_ns = source_path.stat().st_mtime_ns
    if _CORRIDOR_CACHE is not None and _CORRIDOR_CACHE[0] == resolved and _CORRIDOR_CACHE[1] == mtime_ns:
        return _CORRIDOR_CACHE[2]
    payload = json.loads(source_path.read_text(encoding="utf-8"))
    _CORRIDOR_CACHE = (resolved, mtime_ns, payload)
    return payload


def build_segment_metadata_dict(
    seg: Dict[str, Any],
    *,
    clear_override: bool = False,
) -> Dict[str, Any]:
    """Build the JSON metadata dict persisted in segments.geometry_json."""
    return {
        "geometry": seg["geometry"],
        "geometry_lnglat": seg.get("geometry_lnglat"),
        "parent_link_id": seg.get("parent_link_id", ""),
        "from_node": seg.get("from_node", seg["from_place_id"]),
        "to_node": seg.get("to_node", seg["to_place_id"]),
        "road_name": seg.get("road_name"),
        "road_ref": seg.get("road_ref"),
        "confidence": seg.get("confidence", 0.80),
        "reasons": seg.get("reasons", seg.get("advisories", [])),
        "override": None if clear_override else seg.get("override"),
        "active_hazards": seg.get("active_hazards", []),
        "speed_factor": seg.get("speed_factor", 1.0),
        "advisories": seg.get("advisories", []),
    }


def seed_corridor_from_cache(
    db_path: str,
    cache_path: Optional[Path] = None,
) -> None:
    """Seed or refresh places and <=2km segments tables from the cached OSM corridor dataset."""
    payload = load_corridor_cache_payload(cache_path)
    built_at = str(payload.get("built_at", ""))

    with get_connection(db_path) as conn:
        places_count = conn.execute("SELECT COUNT(*) FROM places;").fetchone()[0]
        segments_count = conn.execute("SELECT COUNT(*) FROM segments;").fetchone()[0]
        build_row = conn.execute(
            "SELECT value FROM app_state WHERE key = 'corridor_build_id';"
        ).fetchone()
        active_disruptions = conn.execute(
            "SELECT COUNT(*) FROM disruptions WHERE active = 1;"
        ).fetchone()[0]

        if (
            places_count > 0
            and segments_count > 0
            and build_row is not None
            and build_row["value"] == built_at
        ):
            return
        if active_disruptions > 0 and places_count > 0 and segments_count > 0:
            return

    now = utc_now_iso()
    place_rows = [
        (
            place["id"],
            place["name"],
            place["role"],
            place["location"]["lat"],
            place["location"]["lng"],
            place["corridor_order"],
            place.get("data_source", "cached"),
        )
        for place in payload["places"]
    ]
    segment_rows = []
    for seg in payload["segments"]:
        geom_meta = build_segment_metadata_dict(seg)
        segment_rows.append(
            (
                seg["id"],
                seg["name"],
                seg["from_place_id"],
                seg["to_place_id"],
                seg["distance_km"],
                seg["base_eta_min"],
                seg["current_eta_min"],
                seg.get("probability", seg.get("risk_score", 0.2)),
                seg.get("risk", seg.get("risk_level", "low")),
                seg["status"],
                json.dumps(geom_meta),
                seg.get("geometry_source", "cached_osm"),
                seg.get("data_source", "simulated"),
                seg.get("updated_at", now),
            )
        )

    with get_connection(db_path) as conn:
        conn.execute("DELETE FROM places;")
        conn.execute("DELETE FROM segments;")
        conn.executemany(
            """
            INSERT INTO places (id, name, role, lat, lng, corridor_order, data_source)
            VALUES (?, ?, ?, ?, ?, ?, ?);
            """,
            place_rows,
        )
        conn.executemany(
            """
            INSERT INTO segments (
                id, name, from_place_id, to_place_id, distance_km,
                base_eta_min, current_eta_min, risk_score, risk_level,
                status, geometry_json, geometry_source, data_source, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            segment_rows,
        )
        conn.execute(
            """
            INSERT INTO app_state (key, value, updated_at)
            VALUES ('corridor_build_id', ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = excluded.updated_at;
            """,
            (built_at, now),
        )
