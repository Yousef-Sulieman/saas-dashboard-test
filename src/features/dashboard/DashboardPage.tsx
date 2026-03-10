'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { createSupabaseBrowser } from '@/lib/supabase/browser'

import { getDashboardData } from '@/lib/data/dashboard'
import { providerLabel, timeAgo } from '@/lib/data/utils'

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

import {
  Wallet,
  TrendingUp,
  ShieldCheck,
  Activity,
  TicketPlus,
  BarChart3,
  CircleAlert,
  CheckCircle2,
  X,
} from 'lucide-react'

type KfsaDecision = 'KILL' | 'FIX' | 'SCALE' | 'ALERT'
type GateStatus = 'PASS' | 'ALERT'

type ToastState = {
  type: 'success' | 'error'
  message: string
} | null

function formatMoney(v: number) {
  return `${Math.round(v).toLocaleString()} SAR`
}

function providerInitial(label?: string | null) {
  const x = (label ?? 'P').trim()
  return x[0]?.toUpperCase() ?? 'P'
}

function decisionBadge(dec: KfsaDecision) {
  if (dec === 'SCALE') return 'border border-emerald-200 bg-emerald-50 text-emerald-700'
  if (dec === 'FIX') return 'border border-amber-200 bg-amber-50 text-amber-700'
  if (dec === 'KILL') return 'border border-rose-200 bg-rose-50 text-rose-700'
  return 'border border-slate-200 bg-slate-100 text-slate-700'
}

export default function DashboardPage() {
  const t = useTranslations()

  const [range, setRange] = useState<'1D' | '7D'>('7D')
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [ticketBusy, setTicketBusy] = useState(false)

  const [spend1d, setSpend1d] = useState(0)
  const [spend7d, setSpend7d] = useState(0)

  const [revenue7d, setRevenue7d] = useState(0)
  const [profit7d, setProfit7d] = useState(0)
  const [margin7d, setMargin7d] = useState<number | null>(null)
  const [poas7d, setPoas7d] = useState<number | null>(null)

  const [gateStatus, setGateStatus] = useState<GateStatus>('ALERT')
  const [decisionType, setDecisionType] = useState<KfsaDecision>('ALERT')
  const [decisionReason, setDecisionReason] = useState<string>('—')

  const [trendData, setTrendData] = useState<{ name: string; poas: number }[]>([])

  const [queue, setQueue] = useState<
    { name: string; type: KfsaDecision; gate: GateStatus; spend: number; poas: string; status: string; reason: string }[]
  >([])

  const [health, setHealth] = useState<{ provider: string; lastSync: string | null; status: 'Healthy' | 'Warning' }[]>([])
  const [toast, setToast] = useState<ToastState>(null)

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showToast = (type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }

    setToast({ type, message })

    toastTimerRef.current = setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 3200)
  }

  const closeToast = () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    setToast(null)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    let mounted = true

    const run = async () => {
      setLoading(true)
      setErr(null)

      const supabase = createSupabaseBrowser()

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

      try {
        const data = await getDashboardData(supabase)
        if (!mounted) return

        setSpend1d(data.spend1d ?? 0)
        setSpend7d(data.spend7d ?? 0)

        setRevenue7d(data.revenue7d ?? 0)
        setProfit7d(data.profitAfterAds7d ?? 0)
        setMargin7d(typeof data.margin7d === 'number' ? data.margin7d : null)
        setPoas7d(typeof data.poas7d === 'number' ? data.poas7d : null)

        setGateStatus((data as any).gateStatus ?? 'ALERT')
        setDecisionType((data as any).decisionType ?? 'ALERT')
        setDecisionReason((data as any).decisionReason ?? '—')

        const sourceTrend = Array.isArray((data as any).trendPoas7d) ? (data as any).trendPoas7d : []
        const tdata = sourceTrend.map((p: any) => ({
          name: String(p.name ?? p.day ?? p.date ?? ''),
          poas: Number(p.value ?? 0),
        }))
        setTrendData(tdata.length ? tdata : [{ name: '—', poas: 0 }])

        const q = Array.isArray((data as any).queueTop)
          ? ((data as any).queueTop as any[]).map((r: any) => ({
              name: String(r.name ?? 'UNKNOWN'),
              type: (r.type as KfsaDecision) ?? 'ALERT',
              gate: (r.gate as GateStatus) ?? 'ALERT',
              spend: Number(r.spend ?? 0),
              poas: String(r.poas ?? '—'),
              status: String(r.status ?? '—'),
              reason: String(r.reason ?? '—'),
            }))
          : []
        setQueue(q)

        const h = Array.isArray((data as any).health)
          ? ((data as any).health as any[]).map((x: any) => ({
              provider: providerLabel(x.provider),
              lastSync: (x.lastSync ?? null) as string | null,
              status: (x.status as 'Healthy' | 'Warning') ?? 'Warning',
            }))
          : []
        setHealth(h)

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

  const handleGenerateTicket = async () => {
    if (ticketBusy) return

    try {
      setTicketBusy(true)
      const supabase = createSupabaseBrowser()
      const { createTicketFromDecisionEngine } = await import('@/lib/data/tickets')
      const res = await createTicketFromDecisionEngine(supabase)
      showToast('success', res.message || 'Ticket generated successfully')
    } catch (e: any) {
      showToast('error', e?.message ?? 'Failed to generate ticket')
    } finally {
      setTicketBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex justify-center px-4">
          <div
            className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border px-4 py-3 shadow-[0_20px_50px_rgba(17,24,39,0.14)] backdrop-blur-sm transition-all duration-300 ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-white/95 text-emerald-700'
                : 'border-rose-200 bg-white/95 text-rose-700'
            }`}
          >
            <div
              className={`mt-0.5 shrink-0 ${
                toast.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={18} strokeWidth={2.3} />
              ) : (
                <CircleAlert size={18} strokeWidth={2.3} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {toast.type === 'success' ? 'Success' : 'Something went wrong'}
              </p>
              <p className="mt-1 text-sm leading-6 text-[#2c2c54]/80">{toast.message}</p>
            </div>

            <button
              type="button"
              onClick={closeToast}
              className="shrink-0 rounded-xl p-1 text-[#2c2c54]/45 transition hover:bg-black/5 hover:text-[#1a1a2e]"
              aria-label="Close notification"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1a1a2e]">
            {t('dashboard.title')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleGenerateTicket}
            disabled={ticketBusy}
            className="group inline-flex items-center gap-2 rounded-2xl border border-[#2c2c54] bg-[#2c2c54] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(44,44,84,0.18)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#1f1f3f] hover:shadow-[0_14px_32px_rgba(44,44,84,0.28)] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
          >
            <TicketPlus size={17} strokeWidth={2.2} />
            {ticketBusy ? 'Generating...' : 'Generate Ticket'}
          </button>

          <div className="inline-flex rounded-2xl border border-[#d5c7a3]/40 bg-white p-1 shadow-sm">
            <button
              onClick={() => setRange('1D')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-300 ${
                range === '1D'
                  ? 'bg-[#b59c5c] text-white shadow-[0_8px_18px_rgba(181,156,92,0.28)]'
                  : 'text-[#2c2c54] hover:bg-[#e6dec5]/30'
              }`}
            >
              1D
            </button>

            <button
              onClick={() => setRange('7D')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-300 ${
                range === '7D'
                  ? 'bg-[#b59c5c] text-white shadow-[0_8px_18px_rgba(181,156,92,0.28)]'
                  : 'text-[#2c2c54] hover:bg-[#e6dec5]/30'
              }`}
            >
              7D
            </button>
          </div>
        </div>
      </div>

      {err && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 shadow-sm">
          <CircleAlert size={18} className="mt-0.5 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-3xl border border-[#d5c7a3]/30 bg-white shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                {t('dashboard.spend_title')}
              </p>
              <p className="mt-4 text-3xl font-bold text-[#1a1a2e]">
                {loading ? '...' : formatMoney(spendShown)}
              </p>
              <p className="mt-2 text-xs text-[#2c2c54]/55">
                Showing {range} range
              </p>
            </div>

            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
              <Wallet size={20} strokeWidth={2.2} />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#f8f6f0] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2c2c54]/55">1D</p>
              <p className="mt-2 text-lg font-bold text-[#1a1a2e]">
                {loading ? '...' : formatMoney(spend1d)}
              </p>
            </div>

            <div className="rounded-2xl bg-[#f8f6f0] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2c2c54]/55">7D</p>
              <p className="mt-2 text-lg font-bold text-[#1a1a2e]">
                {loading ? '...' : formatMoney(spend7d)}
              </p>
            </div>
          </div>
        </Card>

        <Card className="rounded-3xl border border-[#d5c7a3]/30 bg-white shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                {t('dashboard.revenue_title')}
              </p>
              <p className="mt-4 text-3xl font-bold text-[#1a1a2e]">
                {loading ? '...' : formatMoney(revenue7d)}
              </p>
              <p className="mt-2 text-xs text-[#2c2c54]/55">
                Revenue over 7 days
              </p>
            </div>

            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
              <TrendingUp size={20} strokeWidth={2.2} />
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-[#f8f6f0] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2c2c54]/55">
              Profit After Ads
            </p>
            <p className="mt-2 text-2xl font-bold text-[#2c2c54]">
              {loading ? '...' : formatMoney(profit7d)}
            </p>
            <p className="mt-2 text-xs text-[#2c2c54]/55">
              Margin: {margin7d === null ? '—' : `${(margin7d * 100).toFixed(1)}%`}
            </p>
          </div>
        </Card>

        <Card className="rounded-3xl border border-[#d5c7a3]/30 bg-white shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                {t('dashboard.poas_title')}
              </p>
              <p className="mt-4 text-3xl font-bold text-[#1a1a2e]">
                {poas7d === null ? '—' : poas7d.toFixed(2)}
              </p>
              <p className="mt-2 text-xs text-[#2c2c54]/55">
                7D performance trend
              </p>
            </div>

            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
              <BarChart3 size={20} strokeWidth={2.2} />
            </div>
          </div>

          <div className="mt-6 h-32 w-full min-w-0 overflow-hidden rounded-2xl bg-[#fcfbf8] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ece6d8" />
                <XAxis dataKey="name" hide />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 16,
                    border: '1px solid #d5c7a3',
                    backgroundColor: '#fffdfa',
                    color: '#1a1a2e',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="poas"
                  stroke="#b59c5c"
                  strokeWidth={3}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="rounded-3xl border border-[#d5c7a3]/30 bg-white shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                {t('dashboard.gate_title')}
              </p>
              <p className="mt-4 text-3xl font-bold text-[#1a1a2e]">
                {loading ? '...' : gateStatus}
              </p>
              <p className="mt-2 text-xs text-[#2c2c54]/55">
                Current gate evaluation
              </p>
            </div>

            <div
              className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border ${
                gateStatus === 'PASS'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                  : 'border-amber-200 bg-amber-50 text-amber-600'
              }`}
            >
              <ShieldCheck size={20} strokeWidth={2.2} />
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-[#f8f6f0] p-4">
            <div className="flex items-center justify-between gap-3">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                  gateStatus === 'PASS'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {loading ? '…' : gateStatus}
              </span>

              <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${decisionBadge(decisionType)}`}>
                {loading ? '…' : decisionType}
              </span>
            </div>

            <p className="mt-4 text-sm leading-6 text-[#2c2c54]/75">
              <span className="font-semibold text-[#1a1a2e]">{t('dashboard.reason')}:</span>{' '}
              {loading ? '…' : decisionReason}
            </p>
          </div>
        </Card>
      </div>

      {/* Main lower grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2 rounded-3xl border border-[#d5c7a3]/30 bg-white shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                {t('dashboard.queue_title')}
              </p>
              <h3 className="mt-2 text-xl font-bold text-[#1a1a2e]">
                Decision Queue
              </h3>
            </div>

            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
              <Activity size={19} strokeWidth={2.2} />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-[#eee7d7] text-[#2c2c54]/65">
                  <th className="pb-4 text-start font-semibold">Campaign</th>
                  <th className="pb-4 text-start font-semibold">Decision</th>
                  <th className="pb-4 text-start font-semibold">Gate</th>
                  <th className="pb-4 text-end font-semibold">Spend</th>
                  <th className="pb-4 text-end font-semibold">POAS</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f3eee3]">
                {(loading ? [] : queue).map((row, i) => (
                  <tr key={i} className="transition-colors duration-300 hover:bg-[#fcfbf8]">
                    <td className="py-4">
                      <div>
                        <p className="font-semibold text-[#1a1a2e]">{row.name}</p>
                        <p className="mt-1 text-xs text-[#2c2c54]/50">{row.status}</p>
                      </div>
                    </td>

                    <td className="py-4">
                      <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${decisionBadge(row.type)}`}>
                        {row.type}
                      </span>
                    </td>

                    <td className="py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          row.gate === 'PASS'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border border-amber-200 bg-amber-50 text-amber-700'
                        }`}
                        title={row.reason}
                      >
                        {row.gate}
                      </span>
                    </td>

                    <td className="py-4 text-end font-medium text-[#2c2c54]">
                      {formatMoney(row.spend)}
                    </td>

                    <td className="py-4 text-end font-bold text-[#1a1a2e]">
                      {row.poas}
                    </td>
                  </tr>
                ))}

                {!loading && queue.length === 0 && (
                  <tr>
                    <td className="py-6 text-sm text-[#2c2c54]/55" colSpan={5}>
                      No campaigns data yet (upload spend CSV first).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="rounded-3xl border border-[#d5c7a3]/30 bg-white shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                {t('dashboard.health_title')}
              </p>
              <h3 className="mt-2 text-xl font-bold text-[#1a1a2e]">
                Data Health
              </h3>
            </div>

            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
              <ShieldCheck size={19} strokeWidth={2.2} />
            </div>
          </div>

          <div className="space-y-3">
            {(loading ? [] : health).map((h, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-2xl border border-[#eee7d7] bg-[#fcfbf8] p-3 transition-all duration-300 hover:border-[#d5c7a3]/50"
              >
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/25 text-sm font-bold text-[#2c2c54]">
                    {providerInitial(h.provider)}
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-[#1a1a2e]">{h.provider}</p>
                    <p className="text-xs text-[#2c2c54]/55">Synced {timeAgo(h.lastSync)}</p>
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                    h.status === 'Healthy'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >
                  {h.status}
                </span>
              </div>
            ))}

            {!loading && health.length === 0 && (
              <div className="rounded-2xl border border-[#eee7d7] bg-[#fcfbf8] p-4 text-sm text-[#2c2c54]/55">
                No import runs yet.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}