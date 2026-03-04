'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '../../components/ui/Card'
import { createSupabaseBrowser } from '@/lib/supabase/browser'
import { fetchWeeklyReview } from '@/lib/data/weekly'
import { safeNum } from '@/lib/data/utils'

type StatItem = { labelKey: string; val: string; change: string }

function pctChange(curr: number, prev: number) {
  if (!Number.isFinite(curr) || !Number.isFinite(prev)) return '—'
  if (prev === 0) {
    if (curr === 0) return '+0%'
    return '+100%'
  }
  const p = ((curr - prev) / Math.abs(prev)) * 100
  const sign = p >= 0 ? '+' : ''
  return `${sign}${p.toFixed(0)}%`
}

function fmtNum(n: number, digits = 2) {
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(digits)
}

function fmtMoneySar(n: number) {
  if (!Number.isFinite(n)) return '—'
  const rounded = Math.round(n)
  return `${rounded.toLocaleString()} SAR`
}

function fmtPct(n01: number) {
  if (!Number.isFinite(n01)) return '—'
  return `${Math.round(n01 * 100)}%`
}

export const WeeklyPage: React.FC = () => {
  const t = useTranslations()
  const supabase = useMemo(() => createSupabaseBrowser(), [])

  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const [stats, setStats] = useState<StatItem[]>([])

  const bullets: string[] = [
    t('weekly.summary.bullets.0'),
    t('weekly.summary.bullets.1'),
    t('weekly.summary.bullets.2'),
  ]

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      setErr(null)

      try {
        const { data: userRes } = await supabase.auth.getUser()
        const user = userRes?.user
        if (!user) throw new Error('Not logged in')

        const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null
        if (!tenantId) throw new Error('No tenant selected')

        const w = await fetchWeeklyReview(supabase, { tenantId })

        const avgPoas = safeNum(w.avg_poas_7d)
        const avgPoasPrev = safeNum(w.avg_poas_prev7d)

        const spend = safeNum(w.spend_7d)
        const spendPrev = safeNum(w.spend_prev7d)

        const newTickets = Number(w.new_tickets_7d ?? 0)
        const newTicketsPrev = Number(w.new_tickets_prev7d ?? 0)

        const closure = safeNum(w.closure_rate_7d)
        const closurePrev = safeNum(w.closure_rate_prev7d)

        setStats([
          {
            labelKey: 'weekly.stats.avg_poas',
            val: fmtNum(avgPoas, 2),
            change: pctChange(avgPoas, avgPoasPrev),
          },
          {
            labelKey: 'weekly.stats.total_spend',
            val: fmtMoneySar(spend),
            change: pctChange(spend, spendPrev),
          },
          {
            labelKey: 'weekly.stats.new_tickets',
            val: String(newTickets),
            change: pctChange(newTickets, newTicketsPrev),
          },
          {
            labelKey: 'weekly.stats.closure_rate',
            val: fmtPct(closure),
            change: pctChange(closure, closurePrev),
          },
        ])
      } catch (e: any) {
        setErr(e?.message ?? 'Failed to load weekly review')
        setStats([])
      } finally {
        setLoading(false)
      }
    }

    run()
  }, [supabase])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{t('weekly.title')}</h1>

      {err && (
        <div className="p-3 rounded-lg border border-red-100 bg-red-50 text-red-700 text-sm">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {loading &&
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="!p-4">
              <div className="h-3 w-28 bg-slate-100 rounded" />
              <div className="h-6 w-24 bg-slate-100 rounded mt-3" />
              <div className="h-3 w-16 bg-slate-100 rounded mt-3" />
            </Card>
          ))}

        {!loading &&
          stats.map((stat, i) => (
            <Card key={i} className="!p-4">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                {t(stat.labelKey)}
              </p>

              <p className="text-xl font-bold text-slate-900 mt-1">{stat.val}</p>

              <p
                className={`text-[10px] font-bold mt-1 ${
                  stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {t('weekly.stats.change_prefix', { change: stat.change })}
              </p>
            </Card>
          ))}
      </div>

      <Card title={t('weekly.executive_summary.title')}>
        <div className="prose prose-sm max-w-none text-slate-600 space-y-4">
          <p>{t('weekly.summary.paragraph')}</p>

          <ul className="list-disc ps-5 space-y-1">
            {bullets.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </Card>
    </div>
  )
}