// src/lib/data/weekly.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { safeNum } from './utils'

export type WeeklyReview = {
  week_start: string
  week_end: string

  spend_7d: number
  spend_prev7d: number

  revenue_7d: number
  revenue_prev7d: number

  avg_poas_7d: number
  avg_poas_prev7d: number

  new_tickets_7d: number
  new_tickets_prev7d: number

  closure_rate_7d: number // 0..1
  closure_rate_prev7d: number // 0..1
}

export async function fetchWeeklyReview(
  supabase: SupabaseClient,
  args: { tenantId: string; endDate?: string }
): Promise<WeeklyReview> {
  const { tenantId, endDate } = args

  const { data, error } = await supabase.rpc('mkt_weekly_review', {
    p_tenant_id: tenantId,
    p_end_date: endDate ?? null,
  })

  if (error) throw new Error(error.message)

  const row = Array.isArray(data) ? data[0] : data
  if (!row) throw new Error('No weekly data')

  return {
    week_start: row.week_start,
    week_end: row.week_end,

    spend_7d: safeNum(row.spend_7d),
    spend_prev7d: safeNum(row.spend_prev7d),

    revenue_7d: safeNum(row.revenue_7d),
    revenue_prev7d: safeNum(row.revenue_prev7d),

    avg_poas_7d: safeNum(row.avg_poas_7d),
    avg_poas_prev7d: safeNum(row.avg_poas_prev7d),

    new_tickets_7d: Number(row.new_tickets_7d ?? 0),
    new_tickets_prev7d: Number(row.new_tickets_prev7d ?? 0),

    closure_rate_7d: safeNum(row.closure_rate_7d),
    closure_rate_prev7d: safeNum(row.closure_rate_prev7d),
  }
}