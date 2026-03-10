'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/Card'
import { createSupabaseBrowser } from '@/lib/supabase/browser'
import { fetchMonthlyCloseSummary, upsertFixedCost, deleteFixedCost } from '@/lib/data/monthly'

type FixedCost = { id: string; label: string; amount_sar: number }

function money(v: number) {
  return `${Math.round(v).toLocaleString()} SAR`
}

function nowMonthYyyyMm() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export default function MonthlyPage() {
  const t = useTranslations()
  const supabase = useMemo(() => createSupabaseBrowser(), [])

  const [month, setMonth] = useState(nowMonthYyyyMm())
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const [summary, setSummary] = useState<{
    revenue: number
    spend: number
    fixed: number
    net: number
    poas_b: number | null
  }>({ revenue: 0, spend: 0, fixed: 0, net: 0, poas_b: null })

  const [fixedCosts, setFixedCosts] = useState<FixedCost[]>([])

  const [openAdd, setOpenAdd] = useState(false)
  const [saving, setSaving] = useState(false)
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')

  const TARGET_POAS_B = 1.7
  const gatePass = summary.poas_b !== null && summary.poas_b >= TARGET_POAS_B

  async function load() {
    setLoading(true)
    setErr(null)

    try {
      const { data: s } = await supabase.auth.getSession()
      if (!s.session) throw new Error('Not logged in')

      const { data: u } = await supabase.auth.getUser()
      const tid = (u.user?.user_metadata as any)?.app_tenant_id ?? null
      if (!tid) throw new Error('No tenant selected')

      const s1 = await fetchMonthlyCloseSummary(supabase, month)
      setSummary({
        revenue: s1.revenue_sar,
        spend: s1.spend_sar,
        fixed: s1.fixed_costs_sar,
        net: s1.net_after_all_costs_sar,
        poas_b: s1.poas_b,
      })

      const { data: rep, error: repErr } = await supabase.rpc('mkt_monthly_close_report', {
        p_month: `${month}-01`,
      })
      if (repErr) throw new Error(repErr.message)

      const rows = (rep ?? []) as any[]
      const list: FixedCost[] = rows
        .filter((r) => r.fixed_label)
        .map((r) => ({
          id: `${r.fixed_label}`,
          label: String(r.fixed_label),
          amount_sar: Number(r.fixed_amount_sar ?? 0),
        }))

      setFixedCosts(list)

      setLoading(false)
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load monthly close')
      setLoading(false)
    }
  }

  async function loadFixedWithIds() {
    const { data, error } = await supabase
      .from('v_mkt_fixed_costs_monthly')
      .select('id,label,amount_sar')
      .eq('month', `${month}-01`)
      .order('label', { ascending: true })

    if (error) return
    setFixedCosts(
      ((data ?? []) as any[]).map((r) => ({
        id: String(r.id),
        label: String(r.label),
        amount_sar: Number(r.amount_sar ?? 0),
      }))
    )
  }

  useEffect(() => {
    load().then(loadFixedWithIds).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month])

  async function onDownload() {
    setErr(null)
    try {
      const { data: s } = await supabase.auth.getSession()
      const token = s.session?.access_token
      if (!token) throw new Error('Not logged in')

      const res = await fetch(`/api/monthly/report?month=${month}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error ?? 'Download failed')
      }

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `monthly_close_${month}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (e: any) {
      setErr(e?.message ?? 'Download failed')
    }
  }

  async function onCreateFixedCost() {
    setErr(null)
    const l = label.trim()
    const a = Number(amount)
    if (!l) return setErr('Label is required')
    if (!Number.isFinite(a)) return setErr('Amount must be a number')

    setSaving(true)
    try {
      await upsertFixedCost(supabase, { monthYyyyMm: month, label: l, amount_sar: a })
      setOpenAdd(false)
      setLabel('')
      setAmount('')
      await load()
      await loadFixedWithIds()
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to add fixed cost')
    } finally {
      setSaving(false)
    }
  }

  async function onDeleteFixedCost(id: string) {
    setErr(null)
    try {
      await deleteFixedCost(supabase, id)
      await load()
      await loadFixedWithIds()
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to delete fixed cost')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1a1a2e]">Monthly Close</h1>
          <p className="text-xs text-[#2c2c54]/60">Month: {month}</p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-[#d5c7a3]/30 bg-white px-3 py-2 text-sm text-[#1a1a2e] outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/30"
          />
          <button
            onClick={onDownload}
            className="rounded-xl border border-[#2c2c54] bg-[#2c2c54] px-4 py-2 text-sm font-medium text-white transition-all duration-300 hover:bg-[#1f1f3f]"
          >
            Download Financial Report
          </button>
        </div>
      </div>

      {err && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card
          title="Fixed Costs Recap"
          className="lg:col-span-1 !rounded-2xl !border !border-[#d5c7a3]/25 !bg-white !shadow-[0_12px_30px_rgba(17,24,39,0.05)]"
        >
          <div className="space-y-3">
            {loading && <div className="text-sm text-[#2c2c54]/60">Loading...</div>}

            {!loading &&
              fixedCosts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#d5c7a3]/15 bg-[#fcfbf8] px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <span className="block truncate text-[#2c2c54]/70">{c.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1a1a2e]">{money(c.amount_sar)}</span>
                    <button
                      onClick={() => onDeleteFixedCost(c.id)}
                      className="text-xs text-red-600 transition-colors hover:text-red-700"
                      title="Delete"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}

            {!loading && fixedCosts.length === 0 && (
              <div className="text-sm text-[#2c2c54]/60">No fixed costs yet.</div>
            )}

            <div className="flex justify-between border-t border-[#d5c7a3]/20 pt-3">
              <span className="text-xs font-bold uppercase text-[#b59c5c]">Total Fixed</span>
              <span className="font-bold text-[#1a1a2e]">{loading ? '—' : money(summary.fixed)}</span>
            </div>

            <div className="pt-3">
              <button
                onClick={() => setOpenAdd(true)}
                className="w-full rounded-xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-3 py-2 text-sm font-semibold text-[#2c2c54] transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20"
              >
                + Add Fixed Cost
              </button>
            </div>
          </div>
        </Card>

        <Card
          title="POAS_B Analysis"
          className="lg:col-span-2 !rounded-2xl !border !border-[#d5c7a3]/25 !bg-white !shadow-[0_12px_30px_rgba(17,24,39,0.05)]"
        >
          <div className="flex h-full flex-col">
            <div className="mb-6 grid grid-cols-2 gap-8">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#b59c5c]">
                  Revenue (Monthly)
                </p>
                <p className="text-2xl font-bold text-[#1a1a2e]">{loading ? '—' : money(summary.revenue)}</p>
                <p className="mt-1 text-xs text-[#2c2c54]/60">Ads Spend: {loading ? '—' : money(summary.spend)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#b59c5c]">
                  Net (After All Costs)
                </p>
                <p className={`text-2xl font-bold ${summary.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {loading ? '—' : money(summary.net)}
                </p>
                <p className="mt-1 text-xs text-[#2c2c54]/60">
                  Net = Revenue - Spend - Fixed
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#d5c7a3]/20 bg-[#fcfbf8] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-[#b59c5c]">POAS_B Performance</span>
                <span className="text-xs font-bold text-[#1a1a2e]">
                  {summary.poas_b === null ? '—' : summary.poas_b.toFixed(2)} (Target {TARGET_POAS_B.toFixed(2)})
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#e6dec5]">
                <div
                  className={`h-full ${gatePass ? 'bg-[#b59c5c]' : 'bg-[#2c2c54]'}`}
                  style={{
                    width:
                      summary.poas_b === null
                        ? '0%'
                        : `${Math.min(200, Math.max(0, (summary.poas_b / TARGET_POAS_B) * 100))}%`,
                  }}
                />
              </div>

              <p className="mt-2 text-[10px] text-[#2c2c54]/60">
                {summary.poas_b === null
                  ? 'Upload sales + spend and add fixed costs to compute POAS_B.'
                  : gatePass
                  ? 'You are above target profitability benchmark.'
                  : 'You are below target profitability benchmark.'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {openAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#d5c7a3]/25 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#d5c7a3]/20 p-5">
              <h3 className="text-lg font-bold text-[#1a1a2e]">Add Fixed Cost</h3>
              <button
                onClick={() => setOpenAdd(false)}
                className="p-2 text-[#2c2c54]/50 transition-colors hover:text-[#1a1a2e]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 p-5">
              <label className="block text-sm">
                <span className="mb-1 block text-[#2c2c54]/65">Label</span>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full rounded-xl border border-[#d5c7a3]/30 px-3 py-2 text-[#1a1a2e] outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/30"
                  placeholder="e.g. Salla Subscription"
                />
              </label>

              <label className="block text-sm">
                <span className="mb-1 block text-[#2c2c54]/65">Amount (SAR)</span>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#d5c7a3]/30 px-3 py-2 text-[#1a1a2e] outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/30"
                  placeholder="e.g. 500"
                />
              </label>
            </div>

            <div className="flex gap-3 border-t border-[#d5c7a3]/20 p-5">
              <button
                onClick={() => setOpenAdd(false)}
                className="flex-1 rounded-xl border border-[#d5c7a3]/35 bg-[#fffdfa] py-2.5 font-semibold text-[#2c2c54] transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                onClick={onCreateFixedCost}
                className="flex-1 rounded-xl bg-[#2c2c54] py-2.5 font-semibold text-white shadow-md transition-all duration-300 hover:bg-[#1f1f3f] disabled:opacity-60"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}