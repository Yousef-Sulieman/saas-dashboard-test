// src/lib/data/types.ts
export type TrendPoint = { name: string; value: number }

//  KFSA only
export type KfsaDecision = 'KILL' | 'FIX' | 'SCALE' | 'ALERT'
export type GateStatus = 'PASS' | 'ALERT'

export type QueueRow = {
  name: string
  type: KfsaDecision
  spend: number
  poas: string
  status: string
  gate: GateStatus
  reason: string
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

  //  Decision output (overall)
  gateStatus: GateStatus
  decisionType: KfsaDecision
  decisionReason: string
  decisionEvidence: string

  //  queue
  queueTop: QueueRow[]

  health: HealthRow[]
}