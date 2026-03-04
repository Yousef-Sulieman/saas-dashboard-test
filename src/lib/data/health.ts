// src/lib/data/health.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import type { HealthRow } from './types'
import { providerLabel } from './utils'

type ImportRunRow = {
  provider: string | null
  status: string | null
  created_at: string | null
}

export async function fetchHealth(supabase: SupabaseClient): Promise<HealthRow[]> {
  const { data, error } = await supabase
    .from('v_mkt_import_runs')
    .select('provider,status,created_at')
    .order('created_at', { ascending: false })
    .limit(30)

  if (error) return []

  const rows = (data ?? []) as ImportRunRow[]
  const lastByProvider = new Map<string, ImportRunRow>()

  for (const r of rows) {
    const key = (r.provider ?? 'unknown').toLowerCase()
    if (!lastByProvider.has(key)) lastByProvider.set(key, r)
  }

  return Array.from(lastByProvider.values())
    .slice(0, 4)
    .map((r) => {
      const st = (r.status ?? '').toUpperCase()
      const ok = st === 'SUCCESS' || st === 'ACCEPTED' || st === 'OK'

      return {
        provider: providerLabel(r.provider),
        lastSync: r.created_at ?? null, // ✅ raw ISO
        status: ok ? 'Healthy' : 'Warning',
      }
    })
}