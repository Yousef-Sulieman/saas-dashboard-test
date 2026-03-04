'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createSupabaseBrowser } from '@/lib/supabase/browser'

type Row = {
  tenant_id: string
  tenants: { name: string } | null
}

export default function SelectTenantPage() {
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) || 'en'
  const supabase = createSupabaseBrowser()

  const [rows, setRows] = useState<Row[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      setMsg(null)

      const { data: sess } = await supabase.auth.getSession()
      if (!sess.session) {
        router.replace(`/${locale}/login`)
        return
      }

      const { data, error } = await supabase
        .from('tenant_users')
        .select('tenant_id, tenants(name)')

      if (error) {
        setMsg(error.message)
        setLoading(false)
        return
      }

      setRows((data as any) ?? [])
      setLoading(false)
    }

    run()
  }, [router, locale, supabase])

  const choose = async (tenantId: string) => {
    setMsg(null)

    const { error } = await supabase.auth.updateUser({
      data: { app_tenant_id: tenantId },
    })
    if (error) return setMsg(error.message)

    await supabase.auth.refreshSession()
    window.location.href = `/${locale}/dashboard`
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 px-4 flex items-center justify-center">
      <div className="w-full max-w-2xl">
        <div className="bg-white border border-slate-100 shadow-xl rounded-2xl p-6 md:p-8">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
                Select Tenant
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Choose which workspace you want to continue with.
              </p>
            </div>
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
              {rows.length} Tenants
            </span>
          </div>

          {/* Content */}
          <div className="mt-6">
            {loading ? (
              <div className="space-y-3">
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                No tenants found for this user.
              </div>
            ) : (
              <div className="grid gap-3">
                {rows.map((r) => (
                  <button
                    key={r.tenant_id}
                    onClick={() => choose(r.tenant_id)}
                    className="group w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {r.tenants?.name ?? 'Tenant'}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 truncate">
                          {r.tenant_id}
                        </div>
                      </div>

                      <div className="shrink-0 inline-flex items-center gap-2">
                        <span className="text-xs font-semibold text-blue-600 opacity-0 group-hover:opacity-100 transition">
                          Continue
                        </span>
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100 group-hover:bg-blue-100 transition">
                          →
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Message */}
            {msg && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {msg}
              </div>
            )}
          </div>

          {/* Footer hint */}
          <div className="mt-6 text-xs text-slate-400">
            Tip: You can switch tenants anytime from your account settings.
          </div>
        </div>
      </div>
    </div>
  )
}