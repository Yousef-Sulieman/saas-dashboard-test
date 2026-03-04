// src/lib/data/dashboard.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DashboardData, QueueRow, TrendPoint } from './types'
import { daysAgo, toYmd } from './utils'
import { fetchSpendDaily7d, aggregateSpend } from './spend'
import { fetchSalesDaily7d, aggregateSales } from './sales'
import { fetchHealth } from './health'

export async function getDashboardData(supabase: SupabaseClient): Promise<DashboardData> {
  const today = toYmd(new Date())
  const from7d = toYmd(daysAgo(6))

  // 1) Spend
  const spendRows = await fetchSpendDaily7d(supabase, from7d)
  const spendAgg = aggregateSpend(spendRows, today)

  // 2) Sales
  let salesAgg = { gross: 0, refunds: 0, discounts: 0, netTotal: 0, byDayNet: new Map<string, number>() }
  try {
    const salesRows = await fetchSalesDaily7d(supabase, from7d)
    salesAgg = aggregateSales(salesRows)
  } catch {
    // view مش جاهز/فاضي → نخليه صفر
  }

  // 3) Derived KPIs
  const revenue7d = salesAgg.netTotal
  const spend7d = spendAgg.spend7d
  const profitAfterAds7d = revenue7d - spend7d
  const margin7d = revenue7d > 0 ? profitAfterAds7d / revenue7d : null
  const poas7d = spend7d > 0 ? revenue7d / spend7d : null

  // 4) Trends (7D)
  const daySet = new Set<string>()
  for (const d of spendAgg.byDay.keys()) daySet.add(d)
  for (const d of salesAgg.byDayNet.keys()) daySet.add(d)

  const daysSorted = Array.from(daySet.values()).sort()

  const trendSpend7d: TrendPoint[] = daysSorted.map((d) => ({
    name: d,
    value: spendAgg.byDay.get(d) ?? 0,
  }))

  const trendPoas7d: TrendPoint[] = daysSorted.map((d) => {
    const s = spendAgg.byDay.get(d) ?? 0
    const net = salesAgg.byDayNet.get(d) ?? 0
    return { name: d, value: s > 0 ? net / s : 0 }
  })

  // 5) Queue top campaigns by spend
  const queueTop: QueueRow[] = Array.from(spendAgg.byCampaign.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([campaignKey, spend]) => ({
      name: campaignKey,
      type: 'KEEP',
      spend,
      poas: '—',
      status: 'Active',
    }))

  // 6) Health
  const health = await fetchHealth(supabase)

  return {
    rangeFrom: from7d,
    rangeTo: today,

    spend1d: spendAgg.spend1d,
    spend7d: spendAgg.spend7d,

    revenue7d,
    profitAfterAds7d,
    margin7d,
    poas7d,

    trendSpend7d,
    trendPoas7d,

    queueTop,
    health,
  }
}