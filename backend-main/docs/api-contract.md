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
| `/meta/mode` | `POST` | Phase 1 / Phase 3 (Active) | Switch mode (`"simulated"` \| `"cached"` \| `"live"` when `live_weather_enabled=true`; otherwise `"live"` returns `422`), persists to SQLite, emits `mode_changed` event |
| `/events` | `GET` | Phase 1 (Active) | In-app alert & system event feed (`limit`, `unread_only`) |
| `/ws/events` | `WS` | Phase 1 (Active) | Real-time WebSocket event stream (`connection_ack` with 20 most recent `EventItem` objects in chronological order, broadcast events, `ping`/`pong`) |
| `/places` | `GET` | Phase 2 (Active) | Key NH-6 corridor places & verified junctions (cached OpenStreetMap Nominatim coordinates) |
| `/segments` | `GET` | Phase 2 / Phase 3 (Active) | GeoJSON `FeatureCollection` of NH-6 `<= 2 km` road subsegments (`cached_osm` `LineString` geometry). Each feature `properties` includes `id`, `name`, `parent_link_id`, `from_place_id`, `to_place_id`, `from_node`, `to_node`, `road_name`, `road_ref`, `distance_km`, `base_eta_min`, `current_eta_min`, `risk` (`low` \| `moderate` \| `high` \| `blocked`; `blocked` requires an explicit block `override`, never risk score alone), `probability`, `confidence`, `reasons`, `override`, `updated_at`, `status`, `active_hazards`, `speed_factor`, `advisories`, `weather` (`condition`, `temperature_c`, `precipitation_mm`, `rain_mm`, `wind_speed_kmh`, `wmo_code`, `data_source`, `is_live`, `provider`, `observed_at`), `geometry_source: "cached_osm"`, `data_source: "simulated"`, `is_live: false`. Optional filters: `bbox=min_lng,min_lat,max_lng,max_lat`, `min_probability`, `risk` (unsupported `risk` values return `422`) |
| `/segments/{seg_id}` | `GET` | Phase 2 / Phase 3 (Active) | Detailed subsegment `risk`, `probability`, `confidence`, `reasons`, `override`, `updated_at`, `weather`, speed factor, advisories, graph nodes, verified road labels, and `cached_osm` geometry |
| `/route` | `POST` | Phase 4 (Active) | Hazard-aware directed route evaluation on the `<= 2 km` NH-6 graph (`nh6_graph.json`). Accepts `preference`: `"safest"` \| `"balanced"` (default) \| `"fastest"`. `safest` minimizes aggregate risk; `fastest` minimizes current ETA; `balanced` minimizes `0.5 * ((eta - min_eta) / min_eta) + 0.5 * (risk - min_risk)` across candidate routes. All preferences exclude `blocked` segments and enforce forward-only graph traversal. Returns `recommended_route_id`, ranked `routes` (`recommended: true` on the preferred route plus available alternates), `geometry_source: "cached_osm"`, `data_source: "simulated"`, `is_live: false`, `route_status: "no_alternate_route_available"` when a single-spine segment is blocked, and `route_status: "unsupported_reverse_direction"` on unverified reverse requests |
| `/simulate` | `POST` | Phase 5 (Active) | Activate a deterministic simulated disruption (`scenario`: `"detour_demo"` blocking `seg-sum-mwr-001` on baseline `route-shillong-bypass`, rerouting onto `route-shillong-city`; or `"no_detour_demo"` blocking single-spine `seg-lum-bdp-001` with no detour; or custom `segment_id` + `blocked`). Only explicit `blocked: true` overrides mark a segment `"blocked"`. Updates segment state, compares before/after recommended routes using `preference` (`safest` \| `balanced` \| `fastest`), sets `reroute_recommended: true` only when the recommended route actually changes, computes `eta_delta_min` relative to the pre-disruption route, publishes `disruption_triggered` (and `reroute_advisory` when applicable) over `EventBus` / `WS /ws/events`, and returns `SimulateResponse` (`data_source: "simulated"`, `is_live: false`) |
| `/simulate/reset` | `POST` | Phase 5 (Active) | Clear active simulated disruptions, restore all corridor segments to baseline state, and publish a `disruption_cleared` event over `EventBus` / `WS /ws/events` |
| `/fleet` | `GET` | Phase 6 (Active) | List simulated Portal 1 fleet vehicles with stable `company_id`, `fleet_id`, `vehicle_id`, `position`, `heading_deg`, `speed_kmh`, `current_segment_id`, `assigned_route_id`, `preference`, `eta_min`, `delay_min`, `status`, `reroute_status`, `data_source: "simulated"`, `is_live: false`, `updated_at` |
| `/fleet/{vehicle_id}` | `GET` | Phase 6 (Active) | Retrieve one simulated vehicle's telemetry, remaining segments, and route assignment (`404` if not found) |
| `/fleet/step` | `POST` | Phase 6 (Active) | Deterministically advance eligible simulated vehicles by `steps` subsegments (`1..50`, optional `vehicle_id`), updating position/ETA and emitting `fleet_update` events over `EventBus` / `WS /ws/events` (no background timer) |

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
