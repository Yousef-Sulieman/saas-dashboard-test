// src/lib/data/sales.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { safeNum } from './utils'

export type SalesDailyRow = {
  date: string
  gross_sales: number | null
  refunds: number | null
  discounts: number | null
  net_revenue: number | null
}

export async function fetchSalesDaily7d(supabase: SupabaseClient, fromYmd: string) {
  const { data, error } = await supabase
    .from('v_mkt_sales_daily')
    .select('date,gross_sales,refunds,discounts,net_revenue')
    .gte('date', fromYmd)
    .order('date', { ascending: true })

  if (error) throw new Error(error.message)
  return (data ?? []) as SalesDailyRow[]
}

export function aggregateSales(rows: SalesDailyRow[]) {
  let gross = 0
  let refunds = 0
  let discounts = 0
  let netTotal = 0

  const byDayNet = new Map<string, number>()
  const daySeen = new Set<string>()

  for (const r of rows) {
    daySeen.add(r.date)

    const g = safeNum(r.gross_sales)
    const rf = safeNum(r.refunds)
    const disc = safeNum(r.discounts)
    const net = safeNum(r.net_revenue)

    gross += g
    refunds += rf
    discounts += disc
    netTotal += net

    byDayNet.set(r.date, (byDayNet.get(r.date) ?? 0) + net)
  }

  // Signals for ALERT Gate
  const daysWithSales = daySeen.size
  const hasSales = rows.length > 0 && daysWithSales > 0

  return { gross, refunds, discounts, netTotal, byDayNet, daysWithSales, hasSales }
}