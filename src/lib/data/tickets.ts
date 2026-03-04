import type { SupabaseClient } from '@supabase/supabase-js'

export type DecisionType = 'KEEP' | 'FIX' | 'STOP'

export type DecisionTicketRow = {
  id: string
  tenant_id: string
  type: DecisionType
  reason: string
  evidence: string
  owner: string | null
  deadline: string | null // YYYY-MM-DD
  outcome: string | null
  status: string | null
  created_at: string | null
}

export async function fetchDecisionTickets(supabase: SupabaseClient) {
  // view: public.v_mkt_decision_tickets
  // لازم تكون موجودة ومُتاحة للـ authenticated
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
  // جيب المستخدم علشان نطلع tenantId من user_metadata
  const { data: uRes, error: uErr } = await supabase.auth.getUser()
  if (uErr) throw new Error(uErr.message)
  const user = uRes?.user
  if (!user) throw new Error('Not logged in')

  const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null
  if (!tenantId) throw new Error('No tenant selected')

  // RPC: public.mkt_create_decision_ticket(p_tenant_id, p_type, p_reason, p_evidence, p_owner, p_deadline, p_outcome)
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

  // function بترجع uuid (id) غالبًا
  return data as string | null
}