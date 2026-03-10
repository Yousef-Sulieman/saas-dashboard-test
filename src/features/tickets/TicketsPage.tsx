'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '../../components/ui/Card'
import { createSupabaseBrowser } from '@/lib/supabase/browser'
import type { DecisionType, DecisionTicketRow } from '@/lib/data/tickets'
import {
  fetchDecisionTickets,
  createDecisionTicket,
  updateDecisionTicketStatus,
} from '@/lib/data/tickets'
import {
  Plus,
  Ticket,
  ChevronRight,
  X,
  CircleAlert,
  ClipboardList,
} from 'lucide-react'

function badgeClass(type: DecisionType) {
  if (type === 'SCALE') return 'border border-emerald-200 bg-emerald-50 text-emerald-700'
  if (type === 'FIX') return 'border border-amber-200 bg-amber-50 text-amber-700'
  if (type === 'KILL') return 'border border-rose-200 bg-rose-50 text-rose-700'
  return 'border border-slate-200 bg-slate-100 text-slate-700'
}

function statusBadgeClass(status?: string | null) {
  const s = (status ?? 'OPEN').toUpperCase()

  if (s === 'DONE' || s === 'RESOLVED' || s === 'CLOSED') {
    return 'border border-emerald-200 bg-emerald-50 text-emerald-700'
  }

  if (s === 'IN_PROGRESS') {
    return 'border border-[#d5c7a3]/45 bg-[#e6dec5]/25 text-[#2c2c54]'
  }

  return 'border border-slate-200 bg-slate-100 text-slate-700'
}

type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'CLOSED' | 'RESOLVED'

function prettifyEvidence(evidence?: string | null) {
  const raw = (evidence ?? '').trim()
  if (!raw) return []

  const clean = raw.replace(/^"|"$/g, '')

  if (clean.includes(',')) {
    return clean
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  }

  return [clean]
}

export const TicketsPage: React.FC = () => {
  const t = useTranslations()

  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const [tickets, setTickets] = useState<DecisionTicketRow[]>([])
  const [selectedTicket, setSelectedTicket] = useState<DecisionTicketRow | null>(null)

  const [openNew, setOpenNew] = useState(false)
  const [saving, setSaving] = useState(false)

  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusValue, setStatusValue] = useState<TicketStatus>('OPEN')
  const [outcomeValue, setOutcomeValue] = useState('')

  const [type, setType] = useState<DecisionType>('FIX')
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState('')
  const [owner, setOwner] = useState('')
  const [deadline, setDeadline] = useState('')
  const [outcome, setOutcome] = useState('')

  const supabase = useMemo(() => createSupabaseBrowser(), [])

  async function load() {
  setLoading(true)
  setErr(null)

  try {
    const { data: s, error: sErr } = await supabase.auth.getSession()
    if (sErr) throw new Error(sErr.message)
    if (!s.session) {
      setTickets([])
      setSelectedTicket(null)
      setErr('Not logged in')
      return
    }

    const { data: uRes, error: uErr } = await supabase.auth.getUser()
    if (uErr) throw new Error(uErr.message)
    if (!uRes.user) {
      setTickets([])
      setSelectedTicket(null)
      setErr('Not logged in')
      return
    }

    const tenantId = (uRes.user.user_metadata as any)?.app_tenant_id ?? null
    if (!tenantId) {
      setTickets([])
      setSelectedTicket(null)
      setErr('No tenant selected')
      return
    }

    const rows = await fetchDecisionTickets(supabase)
    setTickets(rows)
  } catch (e: any) {
    setErr(e?.message ?? 'Failed to load tickets')
    setTickets([])
    setSelectedTicket(null)
  } finally {
    setLoading(false)
  }
}

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function onCreate() {
    setErr(null)

    const r = reason.trim()
    const ev = evidence.trim()

    if (!r || !ev) {
      setErr('Reason + Evidence are required')
      return
    }

    setSaving(true)
    try {
      await createDecisionTicket(supabase, {
        type,
        reason: r,
        evidence: ev,
        owner: owner.trim() ? owner.trim() : null,
        deadline: deadline ? deadline : null,
        outcome: outcome.trim() ? outcome.trim() : null,
      })

      setOpenNew(false)
      setType('FIX')
      setReason('')
      setEvidence('')
      setOwner('')
      setDeadline('')
      setOutcome('')

      await load()
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to create ticket')
    } finally {
      setSaving(false)
    }
  }

  async function onUpdateStatus() {
    if (!selectedTicket) return

    setErr(null)
    setUpdatingStatus(true)

    try {
      await updateDecisionTicketStatus(supabase, {
        ticketId: selectedTicket.id,
        status: statusValue,
        outcome: outcomeValue.trim() ? outcomeValue.trim() : null,
      })

      setSelectedTicket(null)
      await load()
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to update status')
    } finally {
      setUpdatingStatus(false)
    }
  }

  const selectedEvidenceLines = useMemo(
    () => prettifyEvidence(selectedTicket?.evidence),
    [selectedTicket]
  )

  return (
    <div className="space-y-8">
      {/* Top */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
        
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1a1a2e]">
            {t('tickets.title')}
          </h1>
         
        </div>

        <button
          onClick={() => setOpenNew(true)}
          className="group inline-flex items-center gap-2 rounded-2xl border border-[#2c2c54] bg-[#2c2c54] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(44,44,84,0.18)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#1f1f3f] hover:shadow-[0_14px_30px_rgba(44,44,84,0.28)]"
        >
          <Plus size={17} strokeWidth={2.4} />
          {t('tickets.new_ticket')}
        </button>
      </div>

      {err && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 shadow-sm">
          <CircleAlert size={18} className="mt-0.5 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <Card className="overflow-hidden rounded-3xl border border-[#d5c7a3]/30 bg-white !p-0 shadow-[0_18px_45px_rgba(17,24,39,0.06)]">
        <div className="flex items-center justify-between border-b border-[#eee7d7] bg-[#fcfbf8] px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
              <Ticket size={20} strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                Tickets Overview
              </p>
              <h3 className="mt-1 text-lg font-bold text-[#1a1a2e]">
                Decision Tickets
              </h3>
            </div>
          </div>

          <div className="rounded-full border border-[#d5c7a3]/40 bg-white px-3 py-1 text-xs font-semibold text-[#2c2c54] shadow-sm">
            {loading ? '...' : `${tickets.length} Tickets`}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="border-b border-[#eee7d7] bg-white text-[#2c2c54]/65">
              <tr>
                <th className="px-6 py-4 text-start font-semibold">Ticket ID</th>
                <th className="px-6 py-4 text-start font-semibold">{t('tickets.type')}</th>
                <th className="px-6 py-4 text-start font-semibold">{t('dashboard.reason')}</th>
                <th className="px-6 py-4 text-start font-semibold">Status</th>
                <th className="px-6 py-4 text-start font-semibold">{t('tickets.owner')}</th>
                <th className="px-6 py-4 text-start font-semibold">{t('tickets.deadline')}</th>
                <th className="px-6 py-4 text-center font-semibold">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#f3eee3]">
              {!loading &&
                tickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className="transition-colors duration-300 hover:bg-[#fcfbf8]"
                  >
                    <td className="px-6 py-4">
                      <span className="inline-flex rounded-xl bg-[#f8f6f0] px-3 py-1.5 font-mono text-xs font-semibold text-[#2c2c54]/70">
                        {ticket.id.slice(0, 8)}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${badgeClass(ticket.type)}`}
                      >
                        {ticket.type}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <p className="max-w-[320px] truncate font-semibold text-[#1a1a2e]">
                        {ticket.reason}
                      </p>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${statusBadgeClass(ticket.status)}`}
                      >
                        {(ticket.status ?? 'OPEN').toUpperCase()}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-[#2c2c54]/75">
                      {ticket.owner ?? '—'}
                    </td>

                    <td className="px-6 py-4 text-[#2c2c54]/60">
                      {ticket.deadline ?? '—'}
                    </td>

                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => {
                          setSelectedTicket(ticket)
                          setStatusValue((ticket.status as TicketStatus) ?? 'OPEN')
                          setOutcomeValue(ticket.outcome ?? '')
                        }}
                        className="group inline-flex items-center gap-2 rounded-xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-3 py-2 text-sm font-semibold text-[#2c2c54] transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20"
                      >
                        Details
                        <ChevronRight size={16} strokeWidth={2.2} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                      </button>
                    </td>
                  </tr>
                ))}

              {loading && (
                <tr>
                  <td className="px-6 py-10" colSpan={7}>
                    <div className="flex items-center gap-3 text-[#2c2c54]/55">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#d5c7a3] border-t-transparent" />
                      Loading tickets...
                    </div>
                  </td>
                </tr>
              )}

              {!loading && tickets.length === 0 && (
                <tr>
                  <td className="px-6 py-12" colSpan={7}>
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c]">
                        <ClipboardList size={24} strokeWidth={2.2} />
                      </div>
                      <p className="text-base font-semibold text-[#1a1a2e]">No tickets yet</p>
                      <p className="mt-1 text-sm text-[#2c2c54]/55">
                        Create your first decision ticket to start tracking actions.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#1a1a2e]/45 backdrop-blur-sm">
          <div className="h-full max-w-2xl max-w-xl border-l border-[#d5c7a3]/25 bg-white shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
            <div className="flex h-full flex-col">
              <div className="border-b border-[#eee7d7] bg-[#fcfbf8] px-6 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="break-all text-xs font-bold uppercase tracking-[0.18em] text-[#b59c5c]">
                      {selectedTicket.id}
                    </p>
                    <h2 className="mt-3 text-2xl font-bold text-[#1a1a2e]">
                      {selectedTicket.reason}
                    </h2>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${badgeClass(selectedTicket.type)}`}
                      >
                        {selectedTicket.type}
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${statusBadgeClass(selectedTicket.status)}`}
                      >
                        {(selectedTicket.status ?? 'OPEN').toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedTicket(null)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d5c7a3]/25 bg-white text-[#2c2c54]/60 transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20 hover:text-[#1a1a2e]"
                  >
                    <X size={18} strokeWidth={2.3} />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
                <div>
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#b59c5c]">
                    {t('tickets.evidence')}
                  </h4>

                  <div className="rounded-2xl border border-[#eee7d7] bg-[#fcfbf8] p-4 text-sm text-[#2c2c54]">
                    {selectedEvidenceLines.length > 1 ? (
                      <ul className="space-y-2">
                        {selectedEvidenceLines.map((line, idx) => (
                          <li
                            key={idx}
                            className="rounded-xl border border-[#eee7d7] bg-white px-3 py-3 font-medium text-[#1a1a2e]"
                          >
                            {line}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="break-words leading-7 italic text-[#2c2c54]/80">
                        "{selectedTicket.evidence}"
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-[#eee7d7] bg-[#fcfbf8] p-4">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#b59c5c]">
                      {t('tickets.owner')}
                    </h4>
                    <p className="text-sm font-semibold text-[#1a1a2e]">
                      {selectedTicket.owner ?? '—'}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#eee7d7] bg-[#fcfbf8] p-4">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#b59c5c]">
                      {t('tickets.deadline')}
                    </h4>
                    <p className="text-sm font-semibold text-[#1a1a2e]">
                      {selectedTicket.deadline ?? '—'}
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#b59c5c]">
                    {t('tickets.outcome')}
                  </h4>
                  <div className="min-h-[56px] rounded-2xl border border-[#eee7d7] bg-[#fcfbf8] p-4 text-sm text-[#1a1a2e]">
                    {selectedTicket.outcome ?? '—'}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#d5c7a3]/30 bg-white p-4 shadow-sm">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="text-sm">
                      <span className="mb-2 block font-medium text-[#2c2c54]/70">Status</span>
                      <select
                        value={statusValue}
                        onChange={(e) => setStatusValue(e.target.value as TicketStatus)}
                        className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="DONE">DONE</option>
                        <option value="CLOSED">CLOSED</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
                    </label>

                    <label className="text-sm">
                      <span className="mb-2 block font-medium text-[#2c2c54]/70">Outcome</span>
                      <input
                        value={outcomeValue}
                        onChange={(e) => setOutcomeValue(e.target.value)}
                        className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 placeholder:text-[#2c2c54]/35 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                        placeholder="optional"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#eee7d7] bg-white px-6 py-5">
                <div className="flex gap-3">
                  <button
                    onClick={onUpdateStatus}
                    className="flex-1 rounded-2xl bg-[#2c2c54] py-3 font-semibold text-white shadow-[0_10px_24px_rgba(44,44,84,0.18)] transition-all duration-300 hover:bg-[#1f1f3f] disabled:opacity-60"
                    disabled={updatingStatus}
                  >
                    {updatingStatus ? 'Saving...' : 'Update Status'}
                  </button>

                  <button
                    onClick={() => setSelectedTicket(null)}
                    className="flex-1 rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] py-3 font-semibold text-[#2c2c54] transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20"
                    disabled={updatingStatus}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {openNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1a2e]/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-[#d5c7a3]/25 bg-white shadow-[0_20px_60px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between border-b border-[#eee7d7] bg-[#fcfbf8] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b59c5c]">
                  New Action
                </p>
                <h3 className="mt-1 text-xl font-bold text-[#1a1a2e]">New Ticket</h3>
              </div>

              <button
                onClick={() => setOpenNew(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d5c7a3]/25 bg-white text-[#2c2c54]/60 transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20 hover:text-[#1a1a2e]"
              >
                <X size={18} strokeWidth={2.3} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-2 block font-medium text-[#2c2c54]/70">Type</span>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as DecisionType)}
                    className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                  >
                    <option value="KILL">KILL</option>
                    <option value="FIX">FIX</option>
                    <option value="SCALE">SCALE</option>
                    <option value="ALERT">ALERT</option>
                  </select>
                </label>

                <label className="text-sm">
                  <span className="mb-2 block font-medium text-[#2c2c54]/70">Deadline</span>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                  />
                </label>
              </div>

              <label className="text-sm">
                <span className="mb-2 block font-medium text-[#2c2c54]/70">Reason *</span>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 placeholder:text-[#2c2c54]/35 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                  placeholder="e.g. High CPA"
                />
              </label>

              <label className="text-sm">
                <span className="mb-2 block font-medium text-[#2c2c54]/70">Evidence *</span>
                <textarea
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                  className="min-h-[110px] w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 placeholder:text-[#2c2c54]/35 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                  placeholder='e.g. "CPA is 45% above target for 3 days"'
                />
              </label>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-2 block font-medium text-[#2c2c54]/70">Owner</span>
                  <input
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 placeholder:text-[#2c2c54]/35 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                    placeholder="optional"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-2 block font-medium text-[#2c2c54]/70">Outcome</span>
                  <input
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="w-full rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-3 text-[#1a1a2e] outline-none transition-all duration-300 placeholder:text-[#2c2c54]/35 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/35"
                    placeholder="optional"
                  />
                </label>
              </div>
            </div>

            <div className="flex gap-3 border-t border-[#eee7d7] bg-white px-6 py-5">
              <button
                onClick={() => setOpenNew(false)}
                className="flex-1 rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] py-3 font-semibold text-[#2c2c54] transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#e6dec5]/20"
                disabled={saving}
              >
                Cancel
              </button>

              <button
                onClick={onCreate}
                className="flex-1 rounded-2xl bg-[#2c2c54] py-3 font-semibold text-white shadow-[0_10px_24px_rgba(44,44,84,0.18)] transition-all duration-300 hover:bg-[#1f1f3f] disabled:opacity-60"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}