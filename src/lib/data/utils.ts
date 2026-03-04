// src/lib/data/utils.ts
export function toYmd(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function daysAgo(n: number) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}

export function safeNum(v: any) {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

export function timeAgo(iso?: string | null) {
  if (!iso) return '—'
  const t = new Date(iso).getTime()
  const now = Date.now()
  const mins = Math.max(0, Math.round((now - t) / 60000))
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  return `${days}d ago`
}

export function providerLabel(p?: string | null) {
  const x = (p ?? '').toLowerCase()
  if (x === 'meta') return 'Meta Ads'
  if (x === 'sales') return 'Sales'
  if (x === 'salla') return 'Salla'
  if (x === 'google') return 'Google Ads'
  if (x === 'tiktok') return 'TikTok Ads'
  return p ?? 'Provider'
}