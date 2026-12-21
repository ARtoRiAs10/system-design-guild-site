/* Back-of-envelope capacity estimation helpers for system design interviews. */
export function qps(dau, actionsPerUserPerDay, peakMultiplier = 2) {
  if (dau <= 0 || actionsPerUserPerDay <= 0) return { avg: 0, peak: 0 }
  const avg = (dau * actionsPerUserPerDay) / 86400
  return { avg, peak: avg * peakMultiplier }
}

export function readWrite(qpsTotal, readRatio = 0.9) {
  return { reads: qpsTotal * readRatio, writes: qpsTotal * (1 - readRatio) }
}

export function storagePerDay(recordsPerDay, bytesPerRecord, replication = 3) {
  return (recordsPerDay * bytesPerRecord * replication) / 1e9
}

export function storageOverYears(gbPerDay, years, compression = 1) {
  return (gbPerDay * 365 * years) / Math.max(0.01, compression)
}

export function bandwidthMbps(qpsValue, payloadKB) {
  // qps * KB * 8 bits / 1000 = Mbps
  return (qpsValue * payloadKB * 8) / 1000
}

export function cacheMemoryGB(workingSetRecords, bytesPerRecord, overhead = 1.5) {
  return (workingSetRecords * bytesPerRecord * overhead) / 1e9
}

export function serversNeeded(peakQps, perServerQps, headroom = 1.5) {
  if (!(perServerQps > 0)) return 1
  return Math.max(1, Math.ceil((peakQps * headroom) / perServerQps))
}

export function availabilityNines(nines) {
  const downtimeMinPerYear = 525600 * Math.pow(10, -nines)
  return { nines, downtimeMinPerYear, downtimeHoursPerYear: downtimeMinPerYear / 60 }
}

export function formatNumber(n, digits = 1) {
  if (!Number.isFinite(n)) return '0'
  const abs = Math.abs(n)
  if (abs >= 1e12) return `${(n / 1e12).toFixed(digits)}T`
  if (abs >= 1e9) return `${(n / 1e9).toFixed(digits)}B`
  if (abs >= 1e6) return `${(n / 1e6).toFixed(digits)}M`
  if (abs >= 1e3) return `${(n / 1e3).toFixed(digits)}K`
  return abs < 100 ? `${n.toFixed(2)}` : `${n.toFixed(digits)}`
}

export function formatBytesGB(gb) {
  if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`
  if (gb >= 1) return `${gb.toFixed(2)} GB`
  return `${(gb * 1000).toFixed(1)} MB`
}

/* Example interview scenario presets for the capacity lab. */
export const CAPACITY_PRESETS = [
  { id: 'url-shortener', name: 'URL shortener (100M writes/day)', dau: 100_000_000, actions: 10, peak: 2, recordBytes: 500, replication: 3, payloadKB: 1, perServerQps: 5000, years: 5 },
  { id: 'twitter-timeline', name: 'Social feed (200M DAU)', dau: 200_000_000, actions: 20, peak: 3, recordBytes: 1000, replication: 3, payloadKB: 3, perServerQps: 3000, years: 5 },
  { id: 'chat', name: 'Chat app (50M DAU)', dau: 50_000_000, actions: 40, peak: 2, recordBytes: 300, replication: 3, payloadKB: 0.5, perServerQps: 5000, years: 3 },
  { id: 'video', name: 'Video streaming (10M DAU)', dau: 10_000_000, actions: 5, peak: 2.5, recordBytes: 5000, replication: 2, payloadKB: 5000, perServerQps: 200, years: 3 },
]
