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

  // Add cost modal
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
      // ensure logged in + tenant selected
      const { data: s } = await supabase.auth.getSession()
      if (!s.session) throw new Error('Not logged in')

      const { data: u } = await supabase.auth.getUser()
      const tid = (u.user?.user_metadata as any)?.app_tenant_id ?? null
      if (!tid) throw new Error('No tenant selected')

      // 1) summary
      const s1 = await fetchMonthlyCloseSummary(supabase, month)
      setSummary({
        revenue: s1.revenue_sar,
        spend: s1.spend_sar,
        fixed: s1.fixed_costs_sar,
        net: s1.net_after_all_costs_sar,
        poas_b: s1.poas_b,
      })

      // 2) breakdown from report RPC (so we don't need direct inv table access)
      const { data: rep, error: repErr } = await supabase.rpc('mkt_monthly_close_report', {
        p_month: `${month}-01`,
      })
      if (repErr) throw new Error(repErr.message)

      const rows = (rep ?? []) as any[]
      const list: FixedCost[] = rows
        .filter((r) => r.fixed_label)
        .map((r) => ({
          id: `${r.fixed_label}`, // label acts as key for UI, delete uses id needs real uuid (we'll fetch id via separate view later if you want)
          label: String(r.fixed_label),
          amount_sar: Number(r.fixed_amount_sar ?? 0),
        }))

      // NOTE: delete needs uuid id. For "full" delete, we should expose id via a view.
      // For now: we implement delete by label with a new RPC or a public view.
      // We'll do the correct way below: add a view to fetch ids.
      setFixedCosts(list)

      setLoading(false)
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load monthly close')
      setLoading(false)
    }
  }

  // ✅ Correct way for delete: fetch fixed costs with ids via a view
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
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Monthly Close</h1>
          <p className="text-xs text-slate-500">Month: {month}</p>
        </div>

        <div className="flex gap-2 items-center">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
          />
          <button
            onClick={onDownload}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg font-medium text-sm"
          >
            Download Financial Report
          </button>
        </div>
      </div>

      {err && (
        <div className="p-3 rounded-lg border border-red-100 bg-red-50 text-red-700 text-sm">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Fixed Costs Recap" className="lg:col-span-1">
          <div className="space-y-3">
            {loading && <div className="text-sm text-slate-500">Loading...</div>}

            {!loading &&
              fixedCosts.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <span className="text-slate-500 truncate block">{c.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{money(c.amount_sar)}</span>
                    <button
                      onClick={() => onDeleteFixedCost(c.id)}
                      className="text-xs text-red-600 hover:underline"
                      title="Delete"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}

            {!loading && fixedCosts.length === 0 && (
              <div className="text-sm text-slate-500">No fixed costs yet.</div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-between">
              <span className="font-bold text-slate-900 uppercase text-xs">Total Fixed</span>
              <span className="font-bold text-slate-900">{loading ? '—' : money(summary.fixed)}</span>
            </div>

            <div className="pt-3">
              <button
                onClick={() => setOpenAdd(true)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                + Add Fixed Cost
              </button>
            </div>
          </div>
        </Card>

        <Card title="POAS_B Analysis" className="lg:col-span-2">
          <div className="flex flex-col h-full">
            <div className="grid grid-cols-2 gap-8 mb-6">
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Revenue (Monthly)</p>
                <p className="text-2xl font-bold text-slate-900">{loading ? '—' : money(summary.revenue)}</p>
                <p className="text-xs text-slate-500 mt-1">Ads Spend: {loading ? '—' : money(summary.spend)}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Net (After All Costs)</p>
                <p className={`text-2xl font-bold ${summary.net >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {loading ? '—' : money(summary.net)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Net = Revenue - Spend - Fixed
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase">POAS_B Performance</span>
                <span className="text-xs font-bold text-slate-900">
                  {summary.poas_b === null ? '—' : summary.poas_b.toFixed(2)} (Target {TARGET_POAS_B.toFixed(2)})
                </span>
              </div>

              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                {/* bar width based on poas (cap at 200%) */}
                <div
                  className="bg-blue-600 h-full"
                  style={{
                    width:
                      summary.poas_b === null
                        ? '0%'
                        : `${Math.min(200, Math.max(0, (summary.poas_b / TARGET_POAS_B) * 100))}%`,
                  }}
                />
              </div>

              <p className="text-[10px] text-slate-500 mt-2">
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

      {/* Add Fixed Cost Modal */}
      {openAdd && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Add Fixed Cost</h3>
              <button onClick={() => setOpenAdd(false)} className="text-slate-400 hover:text-slate-600 p-2">
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <label className="text-sm block">
                <span className="block text-slate-500 mb-1">Label</span>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                  placeholder="e.g. Salla Subscription"
                />
              </label>

              <label className="text-sm block">
                <span className="block text-slate-500 mb-1">Amount (SAR)</span>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                  placeholder="e.g. 500"
                />
              </label>
            </div>

            <div className="p-5 border-t border-slate-100 flex gap-3">
              <button
                onClick={() => setOpenAdd(false)}
                className="flex-1 py-2.5 border border-slate-200 rounded-lg font-semibold text-slate-700"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                onClick={onCreateFixedCost}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-semibold shadow-md disabled:opacity-60"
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