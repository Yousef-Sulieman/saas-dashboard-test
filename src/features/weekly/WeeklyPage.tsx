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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#1a1a2e]">{t('weekly.title')}</h1>
      </div>

      {err && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {loading &&
          Array.from({ length: 4 }).map((_, i) => (
            <Card
              key={i}
              className="!rounded-2xl !border !border-[#d5c7a3]/25 !bg-white !p-4 !shadow-[0_12px_30px_rgba(17,24,39,0.05)]"
            >
              <div className="h-3 w-28 rounded bg-[#e6dec5]/35" />
              <div className="mt-3 h-6 w-24 rounded bg-[#2c2c54]/10" />
              <div className="mt-3 h-3 w-16 rounded bg-[#e6dec5]/35" />
            </Card>
          ))}

        {!loading &&
          stats.map((stat, i) => (
            <Card
              key={i}
              className="!rounded-2xl !border !border-[#d5c7a3]/25 !bg-white !p-4 !shadow-[0_12px_30px_rgba(17,24,39,0.05)] transition-all duration-300 hover:-translate-y-0.5 hover:!border-[#b59c5c]/45 hover:!shadow-[0_16px_36px_rgba(44,44,84,0.08)]"
            >
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#b59c5c]">
                {t(stat.labelKey)}
              </p>

              <p className="mt-1 text-xl font-bold text-[#1a1a2e]">{stat.val}</p>

              <p
                className={`mt-1 text-[10px] font-bold ${
                  stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {t('weekly.stats.change_prefix', { change: stat.change })}
              </p>
            </Card>
          ))}
      </div>

      <Card
        title={t('weekly.executive_summary.title')}
        className="!rounded-2xl !border !border-[#d5c7a3]/25 !bg-white !shadow-[0_12px_30px_rgba(17,24,39,0.05)]"
      >
        <div className="space-y-4 text-sm text-[#2c2c54]/80">
          <p className="leading-7">{t('weekly.summary.paragraph')}</p>

          <ul className="list-disc space-y-1 ps-5 marker:text-[#b59c5c]">
            {bullets.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </Card>
    </div>
  )
}