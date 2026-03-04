'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '../../components/ui/Card'
import { createSupabaseBrowser } from '@/lib/supabase/browser'
import type { DecisionType, DecisionTicketRow } from '@/lib/data/tickets'
import { fetchDecisionTickets, createDecisionTicket } from '@/lib/data/tickets'

function badgeClass(type: DecisionType) {
  if (type === 'KEEP') return 'bg-green-100 text-green-700'
  if (type === 'FIX') return 'bg-amber-100 text-amber-700'
  return 'bg-red-100 text-red-700'
}

export const TicketsPage: React.FC = () => {
  const t = useTranslations()

  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const [tickets, setTickets] = useState<DecisionTicketRow[]>([])
  const [selectedTicket, setSelectedTicket] = useState<DecisionTicketRow | null>(null)

  // New Ticket modal
  const [openNew, setOpenNew] = useState(false)
  const [saving, setSaving] = useState(false)

  const [type, setType] = useState<DecisionType>('FIX')
  const [reason, setReason] = useState('')
  const [evidence, setEvidence] = useState('')
  const [owner, setOwner] = useState('')
  const [deadline, setDeadline] = useState('') // YYYY-MM-DD
  const [outcome, setOutcome] = useState('')

  const supabase = useMemo(() => createSupabaseBrowser(), [])

  async function load() {
    setLoading(true)
    setErr(null)
    try {
      const rows = await fetchDecisionTickets(supabase)
      setTickets(rows)
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load tickets')
      setTickets([])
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

      // reset + close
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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('tickets.title')}</h1>

        <button
          onClick={() => setOpenNew(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium shadow-sm hover:bg-blue-700 transition-colors"
        >
          + {t('tickets.new_ticket')}
        </button>
      </div>

      {err && (
        <div className="p-3 rounded-lg border border-red-100 bg-red-50 text-red-700 text-sm">
          {err}
        </div>
      )}

      <Card className="!p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-6 py-4 font-semibold text-start">Ticket ID</th>
                <th className="px-6 py-4 font-semibold text-start">{t('tickets.type')}</th>
                <th className="px-6 py-4 font-semibold text-start">{t('dashboard.reason')}</th>
                <th className="px-6 py-4 font-semibold text-start">{t('tickets.owner')}</th>
                <th className="px-6 py-4 font-semibold text-start">{t('tickets.deadline')}</th>
                <th className="px-6 py-4 font-semibold text-center">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {!loading &&
                tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-slate-50/50">
                    <td className="px-6 py-4 font-mono text-slate-500">
                      {ticket.id.slice(0, 8)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-[10px] font-bold ${badgeClass(ticket.type)}`}>
                        {ticket.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-900 font-medium">{ticket.reason}</td>
                    <td className="px-6 py-4 text-slate-600">{ticket.owner ?? '—'}</td>
                    <td className="px-6 py-4 text-slate-500">{ticket.deadline ?? '—'}</td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => setSelectedTicket(ticket)}
                        className="text-blue-600 font-medium hover:underline"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}

              {loading && (
                <tr>
                  <td className="px-6 py-6 text-slate-500" colSpan={6}>
                    Loading...
                  </td>
                </tr>
              )}

              {!loading && tickets.length === 0 && (
                <tr>
                  <td className="px-6 py-6 text-slate-500" colSpan={6}>
                    No tickets yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Details Drawer */}
      {selectedTicket && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl">
            <div className="p-6 h-full flex flex-col">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">
                    {selectedTicket.id}
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedTicket.reason}</h2>
                </div>
                <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-slate-600 p-2">
                  ✕
                </button>
              </div>

              <div className="flex-1 space-y-6">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    {t('tickets.evidence')}
                  </h4>
                  <div className="bg-slate-50 rounded-lg p-4 border border-slate-100 text-sm text-slate-700 leading-relaxed italic">
                    "{selectedTicket.evidence}"
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                      {t('tickets.owner')}
                    </h4>
                    <p className="text-sm font-medium text-slate-900">{selectedTicket.owner ?? '—'}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                      {t('tickets.deadline')}
                    </h4>
                    <p className="text-sm font-medium text-slate-900">{selectedTicket.deadline ?? '—'}</p>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    {t('tickets.outcome')}
                  </h4>
                  <p className="text-sm font-medium text-slate-900">{selectedTicket.outcome ?? '—'}</p>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 flex space-x-3 rtl:space-x-reverse">
                <button className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-semibold shadow-md">
                  Update Status
                </button>
                <button className="flex-1 py-2.5 border border-slate-200 rounded-lg font-semibold text-slate-600">
                  Add Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Ticket Modal */}
      {openNew && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">New Ticket</h3>
              <button onClick={() => setOpenNew(false)} className="text-slate-400 hover:text-slate-600 p-2">
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="block text-slate-500 mb-1">Type</span>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as DecisionType)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2"
                  >
                    <option value="KEEP">KEEP</option>
                    <option value="FIX">FIX</option>
                    <option value="STOP">STOP</option>
                  </select>
                </label>

                <label className="text-sm">
                  <span className="block text-slate-500 mb-1">Deadline</span>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2"
                  />
                </label>
              </div>

              <label className="text-sm">
                <span className="block text-slate-500 mb-1">Reason *</span>
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2"
                  placeholder="e.g. High CPA"
                />
              </label>

              <label className="text-sm">
                <span className="block text-slate-500 mb-1">Evidence *</span>
                <textarea
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 min-h-[90px]"
                  placeholder='e.g. "CPA is 45% above target for 3 days"'
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="block text-slate-500 mb-1">Owner</span>
                  <input
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2"
                    placeholder="optional"
                  />
                </label>

                <label className="text-sm">
                  <span className="block text-slate-500 mb-1">Outcome</span>
                  <input
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2"
                    placeholder="optional"
                  />
                </label>
              </div>
            </div>

            <div className="p-5 border-t border-slate-100 flex gap-3">
              <button
                onClick={() => setOpenNew(false)}
                className="flex-1 py-2.5 border border-slate-200 rounded-lg font-semibold text-slate-700"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                onClick={onCreate}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-semibold shadow-md disabled:opacity-60"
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