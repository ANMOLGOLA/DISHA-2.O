/**
 * Data formatting utilities ensuring tabular numerals and clean display strings.
 */

export function formatDistance(km: number): string {
  return `${km.toLocaleString('en-IN', { maximumFractionDigits: 1 })} km`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${Math.round(minutes)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMins = Math.round(minutes % 60);
  return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`;
}

export function formatConfidence(score: number): string {
  const percent = score <= 1 ? Math.round(score * 100) : Math.round(score);
  return `${percent}%`;
}

export function formatCoordinates(lat: number, lon: number): string {
  return `${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E`;
}
