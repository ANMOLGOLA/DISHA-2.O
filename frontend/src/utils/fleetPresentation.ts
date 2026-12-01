import { AdminTruck, Vehicle } from '../api/types';

export const DEFAULT_DEMO_VDO_ID = 'i6Qc95P';

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeHeadingDeg(headingDeg?: number | null): number {
  if (typeof headingDeg !== 'number' || Number.isNaN(headingDeg)) return 0;
  const normalized = ((headingDeg % 360) + 360) % 360;
  return Math.round(normalized * 10) / 10;
}

export function isRealMdvrStreamConfigured(
  vdoStreamId?: string | null,
  liveMdvrFlag = false
): boolean {
  if (liveMdvrFlag) return true;
  const trimmed = (vdoStreamId || '').trim();
  if (!trimmed) return false;
  return trimmed !== DEFAULT_DEMO_VDO_ID;
}

export function isSimulatedTelemetry(
  dataSource?: string | null,
  isLive?: boolean | null
): boolean {
  if (isLive === false) return true;
  return !dataSource || dataSource === 'simulated';
}

export function getTelemetrySourceLabel(
  dataSource?: string | null,
  isLive?: boolean | null
): string {
  return isSimulatedTelemetry(dataSource, isLive)
    ? 'Simulated telemetry · Non-live'
    : 'Live telemetry';
}

export function mergeBackendFleetVehicles(
  fleetVehicles: Vehicle[],
  adminEnriched: AdminTruck[] | null
): AdminTruck[] {
  const adminById = new Map((adminEnriched || []).map((t) => [t.id, t]));

  if (fleetVehicles.length > 0) {
    return fleetVehicles.map((v): AdminTruck => {
      const meta = adminById.get(v.id);
      const lat = typeof v.lat === 'number' ? v.lat : (meta?.lat ?? 25.5788);
      const lng = typeof v.lng === 'number' ? v.lng : (meta?.lng ?? 91.8933);
      const status: AdminTruck['status'] =
        meta?.status ??
        (v.status === 'Rerouted'
          ? 'Rerouted'
          : v.at_risk
            ? 'Alert'
            : v.status === 'Holding'
              ? 'Holding'
              : 'Moving');

      return {
        id: v.id,
        reg: meta?.reg || v.callsign || v.id,
        callsign: v.callsign || meta?.reg || v.id,
        driver: meta?.driver || 'Assigned Driver',
        cargo: meta?.cargo || v.cargo,
        corridor: meta?.corridor || `${v.origin} → ${v.destination} (${v.assigned_route_id || 'NH-6'})`,
        status,
        speedKmh: typeof v.speed_kmh === 'number' ? v.speed_kmh : (meta?.speedKmh ?? 0),
        lat,
        lng,
        heading_deg: typeof v.heading_deg === 'number' ? v.heading_deg : meta?.heading_deg,
        dmsStatus: meta?.dmsStatus || 'Attentive',
        adasStatus: meta?.adasStatus || 'Lane Locked',
        cargoTemp: meta?.cargoTemp || 'Nominal',
        signal: meta?.signal || '4G · Simulated',
        mdvrChannels: meta?.mdvrChannels ?? 4,
        vdoStreamId: meta?.vdoStreamId ?? DEFAULT_DEMO_VDO_ID,
        eta_min: v.eta_min ?? meta?.eta_min,
        delay_min: v.delay_min ?? meta?.delay_min,
        current_segment_id: v.active_segment_id || meta?.current_segment_id || null,
        assigned_route_id: v.assigned_route_id,
        origin: v.origin,
        destination: v.destination,
        data_source: v.data_source || 'simulated',
        is_live: typeof v.is_live === 'boolean' ? v.is_live : false,
        updated_at: v.updated_at,
      };
    });
  }

  return (adminEnriched || []).map((t) => ({
    ...t,
    callsign: t.callsign || t.reg,
    data_source: t.data_source || 'simulated',
    is_live: typeof t.is_live === 'boolean' ? t.is_live : false,
  }));
}

const STATUS_COLORS: Record<AdminTruck['status'], { accent: string; cab: string; trailer: string }> = {
  Moving: { accent: '#2BB673', cab: '#16A34A', trailer: '#F8FAFC' },
  Rerouted: { accent: '#FF9933', cab: '#EA580C', trailer: '#FFF7ED' },
  Holding: { accent: '#F59E0B', cab: '#D97706', trailer: '#FEF3C7' },
  Alert: { accent: '#E5383B', cab: '#DC2626', trailer: '#FEE2E2' },
};

/**
 * Render a compact, lightweight pseudo-3D / isometric top-angle vector truck rotated by heading_deg.
 * 0 deg points North (up), 90 deg East (right), 180 deg South (down), 270 deg West (left).
 */
export function buildTruckMarkerHtml(params: {
  id: string;
  label: string;
  headingDeg?: number | null;
  status: AdminTruck['status'];
  selected: boolean;
  isLight?: boolean;
}): string {
  const { id, label, headingDeg, status, selected, isLight = false } = params;
  const heading = normalizeHeadingDeg(headingDeg);
  const palette = STATUS_COLORS[status] || STATUS_COLORS.Moving;
  const safeLabel = escapeHtml(label);
  const safeAria = escapeHtml(
    `Truck ${label}, ${status}, heading ${Math.round(heading)} degrees${selected ? ', selected' : ''}`
  );

  const ringBg = selected ? '#FF9933' : palette.accent;
  const badgeBg = selected
    ? '#FF9933'
    : isLight
      ? 'rgba(255, 255, 255, 0.96)'
      : 'rgba(7, 13, 31, 0.92)';
  const badgeText = selected ? '#FFFFFF' : isLight ? '#0E1530' : '#FFFFFF';
  const badgeBorder = selected
    ? '#FFFFFF'
    : isLight
      ? 'rgba(14, 21, 48, 0.25)'
      : 'rgba(255, 255, 255, 0.22)';

  const svgSize = selected ? 38 : 32;
  const haloShadow = selected
    ? `0 0 0 4px rgba(255, 153, 51, 0.38), 0 6px 14px rgba(0, 0, 0, 0.45)`
    : `0 3px 8px rgba(0, 0, 0, 0.35)`;

  return `
    <div
      role="button"
      tabindex="0"
      aria-label="${safeAria}"
      data-truck-marker="${escapeHtml(id)}"
      data-heading-deg="${heading}"
      data-selected="${selected ? 'true' : 'false'}"
      style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;"
    >
      <div
        style="
          width:${svgSize + 8}px;
          height:${svgSize + 8}px;
          border-radius:9999px;
          background:${selected ? 'rgba(255,153,51,0.22)' : 'rgba(7,13,31,0.72)'};
          border:2px solid ${ringBg};
          box-shadow:${haloShadow};
          display:flex;
          align-items:center;
          justify-content:center;
          transition:transform 180ms ease;
        "
      >
        <div style="transform:rotate(${heading}deg);transform-origin:center;width:${svgSize}px;height:${svgSize}px;display:flex;align-items:center;justify-content:center;">
          <svg width="${svgSize}" height="${svgSize}" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <!-- Ground drop shadow for 3D depth -->
            <rect x="13" y="8" width="16" height="27" rx="3" fill="rgba(0,0,0,0.34)" />
            <!-- Rear wheels -->
            <rect x="10" y="21" width="3" height="6" rx="1" fill="#1E293B" />
            <rect x="27" y="21" width="3" height="6" rx="1" fill="#1E293B" />
            <rect x="10" y="28" width="3" height="5" rx="1" fill="#1E293B" />
            <rect x="27" y="28" width="3" height="5" rx="1" fill="#1E293B" />
            <!-- 3D cargo box: shaded right wall + bright roof deck -->
            <rect x="12" y="14" width="16" height="20" rx="2" fill="#CBD5E1" stroke="#0F172A" stroke-width="1.2" />
            <rect x="12.5" y="14.5" width="13" height="18.5" rx="1.5" fill="${palette.trailer}" />
            <line x1="15" y1="18" x2="23" y2="18" stroke="#94A3B8" stroke-width="1" />
            <line x1="15" y1="22" x2="23" y2="22" stroke="#94A3B8" stroke-width="1" />
            <line x1="15" y1="26" x2="23" y2="26" stroke="#94A3B8" stroke-width="1" />
            <!-- Tractor cab (3D beveled front pointing North/0deg) -->
            <path d="M13 14 L14 7.5 C14.3 6 15.5 5 17 5 L23 5 C24.5 5 25.7 6 26 7.5 L27 14 Z" fill="${palette.cab}" stroke="#0F172A" stroke-width="1.2" />
            <!-- Windshield -->
            <path d="M15 9.2 L15.6 7 C15.8 6.4 16.4 6 17.2 6 L22.8 6 C23.6 6 24.2 6.4 24.4 7 L25 9.2 Z" fill="#38BDF8" />
            <!-- Headlight accents + forward direction nose notch -->
            <circle cx="15.5" cy="5.6" r="1" fill="#FDE047" />
            <circle cx="24.5" cy="5.6" r="1" fill="#FDE047" />
            <polygon points="20,1.5 23,4.5 17,4.5" fill="${ringBg}" />
          </svg>
        </div>
      </div>
      <span
        style="
          margin-top:3px;
          background:${badgeBg};
          color:${badgeText};
          border:1px solid ${badgeBorder};
          padding:1px 6px;
          border-radius:6px;
          font-family:'JetBrains Mono',monospace;
          font-size:10px;
          font-weight:700;
          line-height:1.3;
          white-space:nowrap;
          box-shadow:0 2px 6px rgba(0,0,0,0.22);
        "
      >
        ${safeLabel}
      </span>
    </div>
  `;
}
