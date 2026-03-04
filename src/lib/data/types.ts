// src/lib/data/types.ts
export type TrendPoint = { name: string; value: number }

export type QueueRow = {
  name: string
  type: 'KEEP' | 'FIX' | 'STOP'
  spend: number
  poas: string
  status: string
}

export type HealthRow = {
  provider: string
  lastSync: string | null
  status: 'Healthy' | 'Warning'
}
export type DashboardData = {
  rangeFrom: string
  rangeTo: string

  spend1d: number
  spend7d: number

  revenue7d: number
  profitAfterAds7d: number
  margin7d: number | null
  poas7d: number | null

  trendSpend7d: TrendPoint[]
  trendPoas7d: TrendPoint[]

  queueTop: QueueRow[]
  health: HealthRow[]
}