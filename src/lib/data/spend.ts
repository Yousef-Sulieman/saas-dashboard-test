// src/lib/data/spend.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { safeNum } from './utils'

export type SpendDailyRow = {
  date: string
  provider: string | null
  campaign_key: string | null
  spend_sar: number | null
  impressions: number | null
  clicks: number | null
}

export async function fetchSpendDaily7d(supabase: SupabaseClient, fromYmd: string) {
  const { data, error } = await supabase
    .from('v_mkt_spend_daily')
    .select('date,provider,campaign_key,spend_sar,impressions,clicks')
    .gte('date', fromYmd)
    .order('date', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as SpendDailyRow[]
}

export function aggregateSpend(rows: SpendDailyRow[], todayYmd: string) {
  let spend7d = 0
  let spend1d = 0

  const byDay = new Map<string, number>()
  const byCampaign = new Map<string, number>()

  for (const r of rows) {
    const spend = safeNum(r.spend_sar)
    spend7d += spend
    if (r.date === todayYmd) spend1d += spend

    byDay.set(r.date, (byDay.get(r.date) ?? 0) + spend)

    const ck = r.campaign_key ?? 'UNKNOWN'
    byCampaign.set(ck, (byCampaign.get(ck) ?? 0) + spend)
  }

  //  Signals for ALERT Gate
  const daysWithSpend = Array.from(byDay.values()).filter((v) => v > 0).length
  const hasSpend = rows.length > 0 && (spend7d > 0 || daysWithSpend > 0)

  return { spend1d, spend7d, byDay, byCampaign, daysWithSpend, hasSpend }
}