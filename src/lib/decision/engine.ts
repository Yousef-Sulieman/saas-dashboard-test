// src/lib/decision/engine.ts
import type { DecisionType } from '@/lib/data/tickets'

export type GateStatus = 'PASS' | 'ALERT'

export type DecisionInput = {
  // KPIs (7D)
  spend7d: number
  revenue7d: number
  poas7d: number | null

  // Data quality signals
  hasSpend: boolean
  hasSales: boolean
  daysWithSpend: number
  daysWithSales: number
}

export type DecisionResult = {
  gate: GateStatus
  decision: DecisionType
  reason: string
  evidence: string
  // queue helper
  score: number
}

/**
 * Gate = ALERT when data is missing/weak/conflicting
 * Decision = KFSA ONLY: KILL/FIX/SCALE/ALERT
 */
export function decideKFSA(input: DecisionInput): DecisionResult {
  // ---------- ALERT GATE ----------
  // Missing core data
  if (!input.hasSpend || !input.hasSales) {
    return {
      gate: 'ALERT',
      decision: 'ALERT',
      reason: 'Data missing',
      evidence: `hasSpend=${input.hasSpend}, hasSales=${input.hasSales}`,
      score: 0,
    }
  }

  // Weak coverage (example rule: need >= 3 days data in last 7)
  if (input.daysWithSpend < 3 || input.daysWithSales < 3) {
    return {
      gate: 'ALERT',
      decision: 'ALERT',
      reason: 'Weak data coverage',
      evidence: `daysWithSpend=${input.daysWithSpend}, daysWithSales=${input.daysWithSales}`,
      score: 0,
    }
  }

  // ---------- DECISION ----------
  const poas = input.poas7d
  if (poas === null) {
    return {
      gate: 'ALERT',
      decision: 'ALERT',
      reason: 'POAS not computable',
      evidence: `spend7d=${input.spend7d}, revenue7d=${input.revenue7d}`,
      score: 0,
    }
  }

  // Thresholds
  const TARGET = 1.2
  const KILL_TH = 0.8
  const SCALE_TH = 1.6

  if (poas < KILL_TH) {
    return {
      gate: 'PASS',
      decision: 'KILL',
      reason: 'POAS below kill threshold',
      evidence: `POAS7D=${poas.toFixed(2)} < ${KILL_TH}`,
      score: -2,
    }
  }

  if (poas < TARGET) {
    return {
      gate: 'PASS',
      decision: 'FIX',
      reason: 'POAS below target',
      evidence: `POAS7D=${poas.toFixed(2)} < Target=${TARGET}`,
      score: -1,
    }
  }

  if (poas >= SCALE_TH) {
    return {
      gate: 'PASS',
      decision: 'SCALE',
      reason: 'POAS well above target',
      evidence: `POAS7D=${poas.toFixed(2)} ≥ ${SCALE_TH}`,
      score: +2,
    }
  }

  return {
    gate: 'PASS',
    decision: 'SCALE', 
    reason: 'POAS meets target',
    evidence: `POAS7D=${poas.toFixed(2)} ≥ Target=${TARGET}`,
    score: +1,
  }
}