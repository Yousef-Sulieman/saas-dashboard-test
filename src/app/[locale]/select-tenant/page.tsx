'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createSupabaseBrowser } from '@/lib/supabase/browser'
import { Building2, ChevronRight, ChevronLeft } from 'lucide-react'

type Row = {
  tenant_id: string
  tenants: { name: string } | null
}

export default function SelectTenantPage() {
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) || 'en'
  const isRtl = locale === 'ar'

  const ArrowIcon = isRtl ? ChevronLeft : ChevronRight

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

    sessionStorage.setItem('tenant_selected', '1')
    sessionStorage.setItem('tenant_id', tenantId)

    window.location.href = `/${locale}/dashboard`
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1a2e] via-[#232344] to-[#2c2c54] px-4 flex items-center justify-center">
      <div className="w-full max-w-2xl">
        <div className="rounded-3xl border border-[#b59c5c] bg-white/95 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)] backdrop-blur-sm transition-all duration-300 hover:border-[#e6dec5] hover:shadow-[0_0_30px_rgba(181,156,92,0.35)] md:p-8">

          {/* Header */}
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1a1a2e] md:text-3xl">
                Select Tenant
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#2c2c54]/70">
                Choose the workspace you want to continue with.
              </p>
            </div>

            <span className="inline-flex items-center rounded-full border border-[#d5c7a3]/50 bg-[#e6dec5]/30 px-3 py-1 text-xs font-semibold text-[#2c2c54] shadow-sm">
              {rows.length} Tenants
            </span>
          </div>

          {/* Content */}
          <div className="mt-6">
            {loading ? (
              <div className="space-y-3">
                <div className="h-16 animate-pulse rounded-2xl border border-[#d5c7a3]/20 bg-gradient-to-r from-[#f8f6f0] to-[#ede7d6]" />
                <div className="h-16 animate-pulse rounded-2xl border border-[#d5c7a3]/20 bg-gradient-to-r from-[#f8f6f0] to-[#ede7d6]" />
                <div className="h-16 animate-pulse rounded-2xl border border-[#d5c7a3]/20 bg-gradient-to-r from-[#f8f6f0] to-[#ede7d6]" />
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-2xl border border-[#d5c7a3]/40 bg-[#e6dec5]/20 p-4 text-sm text-[#2c2c54]">
                No tenants found for this user.
              </div>
            ) : (
              <div className="grid gap-3">
                {rows.map((r) => (
                  <button
                    key={r.tenant_id}
                    onClick={() => choose(r.tenant_id)}
                    className="group w-full overflow-hidden rounded-2xl border border-[#d5c7a3]/35 bg-white px-4 py-4 text-start shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#b59c5c] hover:bg-[#fffdfa] hover:shadow-[0_12px_28px_rgba(44,44,84,0.12)] focus:outline-none focus:ring-2 focus:ring-[#d5c7a3]/50"
                  >
                    <div className="flex items-center gap-3">

                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#d5c7a3]/35 bg-[#fcfbf8] text-[#2c2c54] transition-all duration-300 group-hover:border-[#b59c5c]/40 group-hover:bg-[#e6dec5]/20">
                        <Building2 size={18} strokeWidth={2.2} />
                      </span>

                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="truncate text-sm font-semibold text-[#1a1a2e] md:text-base">
                          {r.tenants?.name ?? 'Tenant'}
                        </div>

                        <div className="mt-1 truncate text-xs text-[#2c2c54]/55">
                          {r.tenant_id}
                        </div>
                      </div>

                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d5c7a3]/50 bg-[#e6dec5]/25 text-[#2c2c54] shadow-sm transition-all duration-300 group-hover:border-[#b59c5c] group-hover:bg-[#b59c5c] group-hover:text-white group-hover:shadow-[0_8px_18px_rgba(181,156,92,0.35)]">
                        <ArrowIcon size={18} strokeWidth={2.4} />
                      </span>

                    </div>
                  </button>
                ))}
              </div>
            )}

            {msg && (
              <div className="mt-4 rounded-2xl border border-[#b59c5c]/35 bg-[#e6dec5]/20 p-3 text-sm text-[#2c2c54]">
                {msg}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-6 border-t border-[#d5c7a3]/25 pt-4 text-xs text-[#2c2c54]/50">
            Tip: You can switch tenants anytime from your account settings.
          </div>

        </div>
      </div>
    </div>
  )
}