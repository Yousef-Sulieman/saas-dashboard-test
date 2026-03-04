'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { createSupabaseBrowser } from '@/lib/supabase/browser'

// ✅ data layer
import { getDashboardData } from '@/lib/data/dashboard'

import { Card } from '@/components/ui/Card'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'

function formatMoney(v: number) {
  return `${Math.round(v).toLocaleString()} SAR`
}

function timeAgo(iso?: string | null) {
  if (!iso) return '—'
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return '—'
  const now = Date.now()
  const mins = Math.max(0, Math.round((now - t) / 60000))
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  return `${days}d ago`
}

function providerLabel(p?: string | null) {
  const x = (p ?? '').toLowerCase()
  if (x === 'meta') return 'Meta Ads'
  if (x === 'salla' || x === 'sales') return 'Sales'
  if (x === 'google') return 'Google Ads'
  if (x === 'tiktok') return 'TikTok Ads'
  return p ?? 'Provider'
}

function providerInitial(label?: string | null) {
  const x = (label ?? 'P').trim()
  return x[0]?.toUpperCase() ?? 'P'
}

type QueueRow = {
  name: string
  type: 'KEEP' | 'FIX' | 'STOP'
  spend: number
  poas: string
  status: string
}

type HealthUIRow = {
  provider: string
  lastSync: string | null // ✅ raw ISO
  status: 'Healthy' | 'Warning'
}

export default function DashboardPage() {
  const t = useTranslations()

  const [range, setRange] = useState<'1D' | '7D'>('7D')

  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  // Spend
  const [spend1d, setSpend1d] = useState(0)
  const [spend7d, setSpend7d] = useState(0)

  // Sales/Profit/POAS/Gate
  const [revenue7d, setRevenue7d] = useState(0)
  const [profit7d, setProfit7d] = useState(0)
  const [margin7d, setMargin7d] = useState<number | null>(null)
  const [poas7d, setPoas7d] = useState<number | null>(null)

  // chart data must have key "poas"
  const [trendData, setTrendData] = useState<{ name: string; poas: number }[]>([])

  const [queue, setQueue] = useState<QueueRow[]>([])
  const [health, setHealth] = useState<HealthUIRow[]>([])

  // Gate (simple target)
  const TARGET_POAS = 1.2
  const gatePass = poas7d !== null && poas7d >= TARGET_POAS

  useEffect(() => {
    let mounted = true

    const run = async () => {
      setLoading(true)
      setErr(null)

      const supabase = createSupabaseBrowser()

      // 1) session first
      const { data: s, error: sErr } = await supabase.auth.getSession()
      if (sErr) {
        if (!mounted) return
        setErr(sErr.message)
        setLoading(false)
        return
      }
      if (!s.session) {
        if (!mounted) return
        setErr('Not logged in')
        setLoading(false)
        return
      }

      // 2) tenant required
      const { data: u, error: uErr } = await supabase.auth.getUser()
      if (uErr || !u.user) {
        if (!mounted) return
        setErr(uErr?.message ?? 'Not logged in')
        setLoading(false)
        return
      }

      const tid = (u.user.user_metadata as any)?.app_tenant_id ?? null
      if (!tid) {
        if (!mounted) return
        setErr('No tenant selected')
        setLoading(false)
        return
      }

      // 3) lib/data/dashboard.ts
      try {
        const data = await getDashboardData(supabase)
        if (!mounted) return

        // Spend
        setSpend1d(data.spend1d ?? 0)
        setSpend7d(data.spend7d ?? 0)

        // Sales/Profit
        setRevenue7d(data.revenue7d ?? 0)
        setProfit7d(data.profitAfterAds7d ?? 0)
        setMargin7d(typeof data.margin7d === 'number' ? data.margin7d : null)

        // POAS
        setPoas7d(typeof data.poas7d === 'number' ? data.poas7d : null)

        // ✅ Trend: use trendPoas7d
        const sourceTrend = Array.isArray((data as any).trendPoas7d) ? (data as any).trendPoas7d : []
        const tdata = sourceTrend.map((p: any) => ({
          name: String(p.name ?? p.day ?? p.date ?? ''),
          poas: Number(p.value ?? 0),
        }))
        setTrendData(tdata.length ? tdata : [{ name: '—', poas: 0 }])

        // ✅ Queue: use queueTop
        const q = Array.isArray((data as any).queueTop)
          ? ((data as any).queueTop as any[]).map((r: any) => ({
              name: String(r.name ?? r.campaign ?? r.campaign_key ?? 'UNKNOWN'),
              type: (r.type as 'KEEP' | 'FIX' | 'STOP') ?? 'KEEP',
              spend: Number(r.spend ?? 0),
              poas: String(r.poas ?? '—'),
              status: String(r.status ?? 'Active'),
            }))
          : []
        setQueue(q)

        // ✅ Health: نخزن raw ISO هنا
        const h = Array.isArray((data as any).health)
          ? ((data as any).health as any[]).map((x: any) => ({
              provider: providerLabel(x.provider),
              lastSync: (x.lastSync ?? x.created_at ?? x.updated_at ?? null) as string | null,
              status: (x.status as 'Healthy' | 'Warning') ?? 'Warning',
            }))
          : []

        setHealth(
          h.length
            ? h
            : [
                { provider: 'Meta Ads', lastSync: null, status: 'Warning' },
                { provider: 'Sales', lastSync: null, status: 'Warning' },
              ]
        )

        setLoading(false)
      } catch (e: any) {
        if (!mounted) return
        setErr(e?.message ?? 'Failed to load dashboard')
        setLoading(false)
      }
    }

    run()

    return () => {
      mounted = false
    }
  }, [])

  const spendShown = useMemo(() => (range === '1D' ? spend1d : spend7d), [range, spend1d, spend7d])

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('dashboard.title')}</h1>
        <div className="flex space-x-2 rtl:space-x-reverse">
          <button
            onClick={() => setRange('1D')}
            className={`px-4 py-2 text-sm rounded-lg shadow-sm font-medium border ${
              range === '1D'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            1D
          </button>
          <button
            onClick={() => setRange('7D')}
            className={`px-4 py-2 text-sm rounded-lg shadow-sm font-medium border ${
              range === '7D'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            7D
          </button>
        </div>
      </div>

      {err && (
        <div className="p-3 rounded-lg border border-red-100 bg-red-50 text-red-700 text-sm">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Spend */}
        <Card title={t('dashboard.spend_title')}>
          <div className="flex flex-col space-y-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">1D</p>
              <p className="text-2xl font-bold text-slate-900">
                {loading ? '...' : formatMoney(spend1d)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">7D</p>
              <p className="text-2xl font-bold text-slate-900">
                {loading ? '...' : formatMoney(spend7d)}
              </p>
              <p className="text-xs text-slate-400 font-medium mt-1">
                Showing: {range} ({loading ? '...' : formatMoney(spendShown)})
              </p>
            </div>
          </div>
        </Card>

        {/* Revenue + Profit */}
        <Card title={t('dashboard.revenue_title')}>
          <div className="flex flex-col space-y-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                Revenue (7D)
              </p>
              <p className="text-2xl font-bold text-slate-900">
                {loading ? '...' : formatMoney(revenue7d)}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-50">
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                Profit After Ads (7D)
              </p>
              <p className="text-2xl font-bold text-blue-600">
                {loading ? '...' : formatMoney(profit7d)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Margin: {margin7d === null ? '—' : `${(margin7d * 100).toFixed(1)}%`}
              </p>
            </div>
          </div>
        </Card>

        {/* POAS + Trend */}
        <Card title={t('dashboard.poas_title')}>
          <div className="h-24 mb-4">
            <div className="flex items-baseline space-x-2 rtl:space-x-reverse">
              <span className="text-3xl font-bold text-slate-900">
                {poas7d === null ? '—' : poas7d.toFixed(2)}
              </span>
              <span className="text-sm text-slate-400 font-medium">
                {poas7d === null ? '—' : `Target ${TARGET_POAS.toFixed(2)}`}
              </span>
            </div>
          </div>

          <div className="h-32 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" hide />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip />
                <Line type="monotone" dataKey="poas" stroke="#3b82f6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Gate */}
        <Card title={t('dashboard.gate_title')}>
          <div className="flex flex-col items-center justify-center py-6">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${
                gatePass ? 'bg-green-100' : 'bg-amber-100'
              }`}
            >
              <span className={`text-2xl font-bold ${gatePass ? 'text-green-700' : 'text-amber-700'}`}>
                {poas7d === null ? '—' : gatePass ? '✓' : '!'}
              </span>
            </div>
            <div className="text-center">
              <span
                className={`px-3 py-1 text-xs font-bold rounded-full border ${
                  poas7d === null
                    ? 'bg-slate-50 text-slate-700 border-slate-100'
                    : gatePass
                    ? 'bg-green-50 text-green-700 border-green-100'
                    : 'bg-amber-50 text-amber-700 border-amber-100'
                }`}
              >
                {poas7d === null ? 'HOLD' : gatePass ? 'PASS' : 'HOLD'}
              </span>

              <p className="mt-3 text-sm text-slate-600">
                <span className="font-semibold">{t('dashboard.reason')}:</span>{' '}
                {poas7d === null
                  ? 'Gate pending (no data)'
                  : gatePass
                  ? `POAS (${poas7d.toFixed(2)}) ≥ Target (${TARGET_POAS.toFixed(2)})`
                  : `POAS (${poas7d.toFixed(2)}) < Target (${TARGET_POAS.toFixed(2)})`}
              </p>
            </div>
          </div>
        </Card>

        {/* Queue */}
        <Card title={t('dashboard.queue_title')} className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="pb-3 font-medium text-start">Campaign</th>
                  <th className="pb-3 font-medium text-start">Type</th>
                  <th className="pb-3 font-medium text-end">Spend</th>
                  <th className="pb-3 font-medium text-end">POAS</th>
                  <th className="pb-3 font-medium text-center">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-50">
                {(loading ? [] : queue).map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 font-medium text-slate-900">{row.name}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          row.type === 'KEEP'
                            ? 'bg-green-100 text-green-700'
                            : row.type === 'FIX'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td className="py-3 text-end text-slate-600">{formatMoney(row.spend)}</td>
                    <td className="py-3 text-end text-slate-900 font-semibold">{row.poas}</td>
                    <td className="py-3 text-center">
                      <span className="w-2 h-2 rounded-full bg-green-500 inline-block"></span>
                    </td>
                  </tr>
                ))}

                {!loading && queue.length === 0 && (
                  <tr>
                    <td className="py-4 text-slate-500" colSpan={5}>
                      No campaigns data yet (upload spend CSV first).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Data Health */}
        <Card title={t('dashboard.health_title')}>
          <div className="space-y-4">
            {(loading ? [] : health).map((h, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className="w-8 h-8 rounded bg-blue-50 flex items-center justify-center text-blue-500">
                    {providerInitial(h.provider)}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{h.provider}</p>
                    <p className="text-[10px] text-slate-400">Synced {timeAgo(h.lastSync)}</p>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-bold uppercase ${
                    h.status === 'Healthy' ? 'text-green-600' : 'text-amber-500'
                  }`}
                >
                  {h.status}
                </span>
              </div>
            ))}

            {!loading && health.length === 0 && (
              <div className="text-xs text-slate-500">No import runs yet.</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}