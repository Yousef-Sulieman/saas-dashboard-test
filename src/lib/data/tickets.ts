import type { SupabaseClient } from '@supabase/supabase-js'
import { getDashboardData } from '@/lib/data/dashboard'

export type DecisionType = 'KILL' | 'FIX' | 'SCALE' | 'ALERT'

export type DecisionTicketRow = {
  id: string
  tenant_id: string
  type: DecisionType
  reason: string
  evidence: string
  owner: string | null
  deadline: string | null
  outcome: string | null
  status: string | null
  created_at: string | null
}

export async function fetchDecisionTickets(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('v_mkt_decision_tickets')
    .select(
      'id, tenant_id, type, reason, evidence, owner, deadline, outcome, status, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) throw new Error(error.message)
  return (data ?? []) as DecisionTicketRow[]
}

export type CreateTicketInput = {
  type: DecisionType
  reason: string
  evidence: string
  owner: string | null
  deadline: string | null
  outcome: string | null
}

export async function createDecisionTicket(
  supabase: SupabaseClient,
  input: CreateTicketInput
) {
  const { data: uRes, error: uErr } = await supabase.auth.getUser()
  if (uErr) throw new Error(uErr.message)

  const user = uRes?.user
  if (!user) throw new Error('Not logged in')

  const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null
  if (!tenantId) throw new Error('No tenant selected')

  const { data, error } = await supabase.rpc('mkt_create_decision_ticket', {
    p_tenant_id: tenantId,
    p_type: input.type,
    p_reason: input.reason,
    p_evidence: input.evidence,
    p_owner: input.owner,
    p_deadline: input.deadline,
    p_outcome: input.outcome,
  })

  if (error) throw new Error(error.message)
  return data as string | null
}

/**
 *  Decision -> Ticket
 */
export async function createTicketFromDecisionEngine(supabase: SupabaseClient) {
  const dashboard = await getDashboardData(supabase)

  const type = dashboard.decisionType
  const reason = dashboard.decisionReason
  const evidence = dashboard.decisionEvidence

  if (!type || !reason || !evidence) {
    throw new Error('Decision engine output is incomplete')
  }

  const existing = await fetchDecisionTickets(supabase)
  const duplicate = existing.find(
    (t) =>
      t.type === type &&
      t.reason === reason &&
      ['OPEN', 'ACTIVE', 'PENDING', null].includes(t.status as any)
  )

  if (duplicate) {
    return {
      created: false,
      ticketId: duplicate.id,
      message: 'Duplicate open ticket already exists',
    }
  }

  const ticketId = await createDecisionTicket(supabase, {
    type,
    reason,
    evidence,
    owner: null,
    deadline: null,
    outcome: null,
  })

  return {
    created: true,
    ticketId,
    message: 'Ticket created from decision engine',
  }
}

/**
 *  Closure
 */
export async function updateDecisionTicketStatus(
  supabase: SupabaseClient,
  args: {
    ticketId: string
    status: 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'CLOSED' | 'RESOLVED'
    outcome?: string | null
  }
) {
  const { data: uRes, error: uErr } = await supabase.auth.getUser()
  if (uErr) throw new Error(uErr.message)

  const user = uRes?.user
  if (!user) throw new Error('Not logged in')

  const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null
  if (!tenantId) throw new Error('No tenant selected')

  const { error } = await supabase.rpc('mkt_update_decision_ticket_status', {
    p_tenant_id: tenantId,
    p_ticket_id: args.ticketId,
    p_status: args.status,
    p_outcome: args.outcome ?? null,
  })

  if (error) throw new Error(error.message)
  return true
}