// src/lib/data/monthly.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { safeNum } from './utils'

export type MonthlyCloseSummary = {
  month: string // YYYY-MM-01
  revenue_sar: number
  spend_sar: number
  fixed_costs_sar: number
  net_after_all_costs_sar: number
  poas_b: number | null
}

export type FixedCostRow = {
  id: string
  month: string // YYYY-MM-01
  label: string
  amount_sar: number
  created_at: string
  updated_at: string
}

export function monthToFirstDay(month: string) {
  // month "YYYY-MM" -> "YYYY-MM-01"
  return `${month}-01`
}

export async function fetchMonthlyCloseSummary(
  supabase: SupabaseClient,
  monthYyyyMm: string
): Promise<MonthlyCloseSummary> {
  const monthDate = monthToFirstDay(monthYyyyMm)

  const { data, error } = await supabase
    .from('v_mkt_monthly_close')
    .select('month,revenue_sar,spend_sar,fixed_costs_sar,net_after_all_costs_sar,poas_b')
    .eq('month', monthDate)
    .single()

  if (error) {
    // لو لسه مفيش بيانات للشهر → رجّع zeros بدل ما تكسر UI
    return {
      month: monthDate,
      revenue_sar: 0,
      spend_sar: 0,
      fixed_costs_sar: 0,
      net_after_all_costs_sar: 0,
      poas_b: null,
    }
  }

  return {
    month: String((data as any).month),
    revenue_sar: safeNum((data as any).revenue_sar),
    spend_sar: safeNum((data as any).spend_sar),
    fixed_costs_sar: safeNum((data as any).fixed_costs_sar),
    net_after_all_costs_sar: safeNum((data as any).net_after_all_costs_sar),
    poas_b: (data as any).poas_b === null ? null : Number((data as any).poas_b),
  }
}

export async function fetchFixedCosts(
  supabase: SupabaseClient,
  monthYyyyMm: string
): Promise<FixedCostRow[]> {
  const monthDate = monthToFirstDay(monthYyyyMm)

  const { data, error } = await supabase
    .from('mkt_fixed_costs_monthly') // ✅ if you expose table in public schema, else use RPC only
    .select('id,month,label,amount_sar,created_at,updated_at')
    .eq('month', monthDate)
    .order('label', { ascending: true })

  // لو جدولك في inv schema ومش exposed في public، سيب الدالة دي مش مستخدمة
  if (error) return []

  return ((data ?? []) as any[]).map((r) => ({
    id: String(r.id),
    month: String(r.month),
    label: String(r.label),
    amount_sar: safeNum(r.amount_sar),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }))
}

/**
 * ✅ الطريق الرسمي (security definer) — نستخدم RPC
 */
export async function upsertFixedCost(
  supabase: SupabaseClient,
  payload: { monthYyyyMm: string; label: string; amount_sar: number }
) {
  const { data, error } = await supabase.rpc('mkt_upsert_fixed_cost_monthly', {
    p_month: monthToFirstDay(payload.monthYyyyMm),
    p_label: payload.label,
    p_amount_sar: payload.amount_sar,
  })

  if (error) throw new Error(error.message)
  return data as string // id
}

export async function deleteFixedCost(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.rpc('mkt_delete_fixed_cost_monthly', { p_id: id })
  if (error) throw new Error(error.message)
  return true
}