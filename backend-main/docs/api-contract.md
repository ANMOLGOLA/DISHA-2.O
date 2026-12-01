# DISHA Backend API Contract

- **Corridor:** `NH-6` (`Guwahati → Shillong → Jowai → Silchar`)
- **Portal Scope:** Current implementation targets **Portal 1** (fleet managers & drivers: vehicle-level route, ETA, risk, rerouting, and alerts). Portal 2 (company-wide manager aggregation, auth, multi-tenant dashboard) is future scope; fleet records in later phases will use stable `company_id`, `fleet_id`, and `vehicle_id` identifiers so Portal 2 can be layered cleanly later.
- **Data Provenance Policy:** All demo/placeholder corridor, route, fleet, weather, and disruption data is explicitly marked `data_source: "simulated" | "cached"` and `is_live: false`. `GeometrySource` accepts `"simulated_placeholder" | "cached_approximate" | "cached_osm"`, where `"cached_osm"` denotes cached OpenStreetMap road-network geometry (`© OpenStreetMap contributors (ODbL 1.0)`, routed via OSRM).
- **Excluded Scope:** Field reports, photo upload/vision verification, dashcam integration, chatbot, voice endpoints, company-wide aggregation, and authentication.

## Core Endpoints

| Endpoint | Method | Phase Status | Purpose & Contract Notes |
| :--- | :--- | :--- | :--- |
| `/health` | `GET` | Phase 1 (Active) | Service health, SQLite readiness, active `data_mode`, WS subscriber count |
| `/meta` | `GET` | Phase 1 (Active) | Corridor stops, active mode, capabilities, excluded scope, endpoint manifest |
| `/meta/mode` | `POST` | Phase 1 / Phase 3 (Admin) | Switch mode (`"simulated"` \| `"cached"` \| `"live"` when `live_weather_enabled=true`; otherwise `"live"` returns `422`), persists to SQLite, emits `mode_changed` event (`admin` only: `401`/`403`) |
| `/events` | `GET` | Phase 1 (Active) | In-app alert & system event feed (`limit`, `unread_only`) |
| `/ws/events` | `WS` | Phase 1 (Active) | Real-time WebSocket event stream (`connection_ack` with 20 most recent `EventItem` objects in chronological order, broadcast events, `ping`/`pong`) |
| `/places` | `GET` | Phase 2 (Active) | Key NH-6 corridor places & verified junctions (cached OpenStreetMap Nominatim coordinates) |
| `/segments` | `GET` | Phase 2 / Phase 3 (Active) | GeoJSON `FeatureCollection` of NH-6 `<= 2 km` road subsegments (`cached_osm` `LineString` geometry). Each feature `properties` includes `id`, `name`, `parent_link_id`, `from_place_id`, `to_place_id`, `from_node`, `to_node`, `road_name`, `road_ref`, `distance_km`, `base_eta_min`, `current_eta_min`, `risk` (`low` \| `moderate` \| `high` \| `blocked`; `blocked` requires an explicit block `override`, never risk score alone), `probability`, `confidence`, `reasons`, `override`, `updated_at`, `status`, `active_hazards`, `speed_factor`, `advisories`, `weather` (`condition`, `temperature_c`, `precipitation_mm`, `rain_mm`, `wind_speed_kmh`, `wmo_code`, `data_source`, `is_live`, `provider`, `observed_at`), `geometry_source: "cached_osm"`, `data_source: "simulated"`, `is_live: false`. Optional filters: `bbox=min_lng,min_lat,max_lng,max_lat`, `min_probability`, `risk` (unsupported `risk` values return `422`) |
| `/segments/{seg_id}` | `GET` | Phase 2 / Phase 3 (Active) | Detailed subsegment `risk`, `probability`, `confidence`, `reasons`, `override`, `updated_at`, `weather`, speed factor, advisories, graph nodes, verified road labels, and `cached_osm` geometry |
| `/route` | `POST` | Phase 4 (Active) | Hazard-aware directed route evaluation on the `<= 2 km` NH-6 graph (`nh6_graph.json`). Accepts `preference`: `"safest"` \| `"balanced"` (default) \| `"fastest"`. `safest` minimizes aggregate risk; `fastest` minimizes current ETA; `balanced` minimizes `0.5 * ((eta - min_eta) / min_eta) + 0.5 * (risk - min_risk)` across candidate routes. All preferences exclude `blocked` segments and enforce forward-only graph traversal. Returns `recommended_route_id`, ranked `routes` (`recommended: true` on the preferred route plus available alternates), `geometry_source: "cached_osm"`, `data_source: "simulated"`, `is_live: false`, `route_status: "no_alternate_route_available"` when a single-spine segment is blocked, and `route_status: "unsupported_reverse_direction"` on unverified reverse requests |
| `/simulate` | `POST` | Phase 5 (Admin) | Activate a deterministic simulated disruption (`admin` only: `401` unauthenticated, `403` driver). Updates segment state, compares before/after recommended routes using `preference` (`safest` \| `balanced` \| `fastest`), sets `reroute_recommended: true` when the recommended route changes, publishes events over `EventBus` / `WS /ws/events`, and returns `SimulateResponse` (`data_source: "simulated"`, `is_live: false`) |
| `/simulate/reset` | `POST` | Phase 5 (Admin) | Clear active simulated disruptions, restore baseline state, and publish `disruption_cleared` (`admin` only: `401`/`403`) |
| `/fleet` | `GET` | Phase 6 (Admin) | Fleet-wide listing of simulated Portal 1 vehicles (`admin` only: `401`/`403`) |
| `/fleet/{vehicle_id}` | `GET` | Phase 6 (Auth + Ownership) | Retrieve vehicle telemetry (`admin`: any vehicle; `driver`: assigned vehicle only, `403` for other vehicles; `401` unauthenticated; `404` if missing) |
| `/driver/vehicle` | `GET` | Auth (Driver) | Return authenticated driver's assigned vehicle or `status: "pending_assignment"` with `vehicle: null` (`401` unauthenticated; `403` for unassigned admin accounts) |
| `/fleet/step` | `POST` | Phase 6 (Admin) | Deterministically advance eligible simulated vehicles by `steps` subsegments (`1..50`) (`admin` only: `401`/`403`) |
| `/voice/query` | `POST` | Extension (Auth + Ownership) | Sarathi Hindi/Hinglish audio Q&A (`Sarvam Saaras STT` -> grounded DISHA answer -> `Sarvam Bulbul TTS`). Requires auth (`401`); drivers cannot query other drivers' vehicles (`403`) |

## Role-Based Authentication & Portal Access (`driver` / `admin`)

### Environment Configuration
- `DISHA_AUTH_SECRET_KEY` (required in production): HMAC-SHA256 signing secret for expiring session JWTs.
- `DISHA_ADMIN_INVITE_CODE`: Server-side invitation code required by `POST /auth/register/admin`.
- `DISHA_AUTH_TOKEN_TTL_MIN` (default `480`): Session token lifetime in minutes.
- Optional seeded admin: `DISHA_SEED_ADMIN_EMAIL` and `DISHA_SEED_ADMIN_PASSWORD` (hashed with Argon2id on startup if absent).

### Auth Endpoints
| Endpoint | Method | Access | Request / Response Notes |
| :--- | :--- | :--- | :--- |
| `/auth/register/driver` | `POST` | Public | `{ email, password, full_name }` (`extra="forbid"`, rejects `role` escalation with `422`). Creates `role="driver"`, `assigned_vehicle_id=null`; returns `201` `AuthSessionResponse` (`access_token`, `token_type="bearer"`, `expires_at`, `user`) |
| `/auth/register/admin` | `POST` | Public + Invite Code | `{ email, password, full_name, invite_code }`. Validates `invite_code` against `DISHA_ADMIN_INVITE_CODE` (`403` if missing/invalid); returns `201` `AuthSessionResponse` |
| `/auth/login` | `POST` | Public | `{ email, password, expected_role? }`. Returns `401` on bad credentials, `403` on `expected_role` mismatch, `200` `AuthSessionResponse` |
| `/auth/login/driver` | `POST` | Public | Driver-portal login (`401` invalid credentials, `403` if account is `admin`) |
| `/auth/login/admin` | `POST` | Public | Admin-portal login (`401` invalid credentials, `403` if account is `driver`) |
| `/auth/me` | `GET` | Authenticated | Requires `Authorization: Bearer <token>` (`401` if missing/expired/revoked); returns `UserPublic` |
| `/auth/logout` | `POST` | Authenticated | Revokes the current token's `jti` in SQLite (`revoked_tokens`) so subsequent requests return `401` |
| `/auth/drivers` | `GET` | Admin only | Lists registered driver accounts (`401`/`403`) |
| `/auth/users/{user_id}/vehicle` | `PATCH` | Admin only | `{ vehicle_id: string \| null }` links/unlinks a fleet vehicle to a `driver` account (`401`/`403`/`404`/`422`) |

### Role & Ownership Enforcement Rules
- **Unauthenticated requests** to protected endpoints return `401 Unauthorized`.
- **Admin-only endpoints** (`GET /fleet`, `POST /fleet/step`, `GET /admin/fleet`, `PATCH /admin/fleet/{id}/stream`, `POST /simulate`, `POST /simulate/reset`, `POST /meta/mode`, `GET /kpis`, `GET /reports`, `GET /drivers`, `PATCH /drivers/{id}/status`, `GET /auth/drivers`, `PATCH /auth/users/{id}/vehicle`) return `403 Forbidden` for `driver` accounts.
- **Driver ownership:** `GET /driver/vehicle` returns `403` to unassigned `admin` accounts and returns `{ assigned: false, status: "pending_assignment", vehicle: null }` to unassigned drivers. `GET /fleet/{vehicle_id}`, `POST /voice/query`, `POST /voice/ask`, and `POST /agent/ask` reject driver requests targeting another vehicle with `403 Forbidden`.
- **General corridor/route/weather reads** (`GET /places`, `GET /segments`, `GET /segments/{seg_id}`, `POST /route`, `GET /weather`, `GET /health`, `GET /meta`) remain available without leaking vehicle-private telemetry.

## Directed Graph Artifact (`app/data/nh6_graph.json`)

Generated by `scripts/build_graph.py` from cached OSM/OSRM geometry (`max_segment_km = 2.0`):
- **Directionality:** `bidirectional: false`, `reverse_routing_verified: false`. Only OSRM-verified forward edges (`Guwahati → Silchar`) are stored in `edges` and `adjacency` so routing never traverses unverified reverse edges.
- **Road Labels:** `road_name` and `road_ref` are mapped per subsegment from the overlapping OSRM step; conflicting legacy highway numbers (e.g., `NH37` paired with `NH27`) are omitted rather than presented as a mismatched pair.
- **Alternate-Path Limitations:** `connectivity_report.alternate_path_analysis` and per-edge `has_alternate_path` identify which links have a verified alternate (`Sumer → Mawryngkneng` loop via Shillong vs. `Shillong Bypass`) and which single-spine links have no alternate route available.

## Simulated Disruption Events (`GET /events` & `WS /ws/events`)

All simulation events use `data_source: "simulated"`, `is_live: false`, and are delivered as `WebSocketFrame` (`type`, `corridor_id`, `data_source`, `is_live`, `payload: EventItem`, `timestamp`):
- `disruption_triggered`: emitted on `POST /simulate` with `segment_id`, `disruption_id`, `severity`, and `metadata` (`scenario`, `disruption_type`, `blocked`, `segment_risk`, `estimated_risk_score`, `route_status`).
- `reroute_advisory`: emitted on `POST /simulate` when rerouting occurs (`recommended_route_id`, `eta_delta_min`, `preference`) or when no detour exists (`route_status: "no_alternate_route_available"`, `alternate_available: false`, `recommended_route_id: null`).
- `disruption_cleared`: emitted on `POST /simulate/reset` with `metadata` (`cleared_disruptions`, `segments_restored`, `fleet_restored`).
- `fleet_update`: emitted on `POST /fleet/step` with `metadata` (`vehicle_id`, `callsign`, `position`, `speed_kmh`, `current_segment_id`, `assigned_route_id`, `eta_min`, `status`).
- `fleet_rerouted`: emitted on `POST /simulate` for each affected vehicle that receives a verified alternate route (`vehicle_id`, `previous_route_id`, `assigned_route_id`, `eta_min`, `delay_min`, `preference`, `route_changed: true`).
- `fleet_alert`: emitted on `POST /simulate` (or `/fleet/step`) when an affected vehicle has no alternate route around a blocked segment (`vehicle_id`, `route_status: "no_alternate_route_available"`).

## Sarathi Hindi/Hinglish Voice Endpoint (`POST /voice/query`)

Accepts a short base64-encoded Hindi/Hinglish audio question, transcribes it with Sarvam Saaras (`saaras:v4` by default, configurable), grounds the answer strictly in DISHA's `CorridorService`, `RoutingService`, and `FleetService` state, and synthesizes a short Hindi spoken reply using Sarvam Bulbul (`bulbul:v3`).

### Configuration
- `SARVAM_API_KEY` (required): Read server-side from process environment or git-ignored `backend-main/.env`. Never hardcode, expose, or return it in responses/logs.
- Optional `DISHA_SARVAM_*` overrides: `DISHA_SARVAM_STT_MODEL` (default `saaras:v4`), `DISHA_SARVAM_STT_MODE` (default `codemix`), `DISHA_SARVAM_TTS_MODEL` (default `bulbul:v3`), `DISHA_SARVAM_TTS_SPEAKER` (default `shubh`), `DISHA_SARVAM_TTS_CODEC` (default `wav`), `DISHA_SARVAM_TIMEOUT_SEC` (default `15.0`).

### Request Body (`SarathiVoiceQueryRequest`)
- `audio_base64` (`string`, required): Base64-encoded audio clip (up to 5 MB decoded; optional `data:audio/...;base64,` prefix supported).
- `audio_format` (`"wav" | "mp3" | "ogg" | "opus" | "webm" | "flac" | "aac" | "m4a"`, default `"wav"`).
- `language_code` (`"hi-IN" | "unknown"`, default `"hi-IN"`).
- `vehicle_id` (`string | null`, optional): Selected fleet vehicle ID (e.g., `"veh-nh6-01"`) for trip route/ETA queries.
- `origin` (`string`, default `"guwahati"`), `destination` (`string`, default `"silchar"`), `preference` (`"safest" | "balanced" | "fastest"`, default `"balanced"`).

### Supported Topics & Unsupported Handling
- **Supported intents:** `corridor_weather`, `road_risk`, `route_options`, `detour`, `vehicle_trip`.
- **Unsupported questions (`intent: "unsupported"`, `supported: false`):** Returns and speaks a brief Hindi notice that Sarathi can only help with DISHA road, weather, disruption, and trip information.

### Response Shape (`SarathiVoiceQueryResponse`)
- `transcript`, `detected_language`, `intent`, `supported`, `answer_text`
- `audio_base64`, `audio_format`, `audio_mime_type`
- `stt_model`, `tts_model`, `tts_speaker`, `vehicle_id`
- `provenance`: `{ corridor_id, data_source, is_live, weather_data_source, weather_is_live, weather_provider, geometry_source, stt_provider, tts_provider, sources_used, generated_at }`

### Error Handling
- `422`: Invalid/empty audio payload, unsupported route pair, or empty speech transcription.
- `404`: Unknown `vehicle_id` or unknown corridor place.
- `503` / `502`: Missing `SARVAM_API_KEY`, Sarvam unreachable/timed out, authentication error, or Sarvam credits/quota exhausted (never returns fabricated answers or fake success).
