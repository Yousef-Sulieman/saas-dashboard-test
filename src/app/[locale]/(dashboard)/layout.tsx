'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import AppShell from '@/components/layout/AppShell'
import { createSupabaseBrowser } from '@/lib/supabase/browser'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) || 'en'

  const supabase = useMemo(() => createSupabaseBrowser(), [])
  const [checking, setChecking] = useState(true)
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    let mounted = true

    const applyGuard = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        const session = data?.session ?? null

        if (!mounted) return

        if (error || !session) {
          setAllowed(false)
          setChecking(false)
          router.replace(`/${locale}/login`)
          return
        }

        // ✅ must select tenant in THIS session
        const tenantSelected = sessionStorage.getItem('tenant_selected')
        const tenantIdInSession = sessionStorage.getItem('tenant_id')

        if (!tenantSelected || !tenantIdInSession) {
          setAllowed(false)
          setChecking(false)
          router.replace(`/${locale}/select-tenant`)
          return
        }

        setAllowed(true)
        setChecking(false)
      } catch {
        if (!mounted) return
        setAllowed(false)
        setChecking(false)
        router.replace(`/${locale}/login`)
      }
    }

    applyGuard()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return

      if (!session) {
        sessionStorage.removeItem('tenant_selected')
        sessionStorage.removeItem('tenant_id')

        setAllowed(false)
        setChecking(false)
        router.replace(`/${locale}/login`)
        return
      }

      const tenantSelected = sessionStorage.getItem('tenant_selected')
      const tenantIdInSession = sessionStorage.getItem('tenant_id')

      if (!tenantSelected || !tenantIdInSession) {
        setAllowed(false)
        setChecking(false)
        router.replace(`/${locale}/select-tenant`)
        return
      }

      setAllowed(true)
      setChecking(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [router, locale, supabase])

  if (checking) {
    return <div style={{ padding: 40 }}>Checking session...</div>
  }

  if (!allowed) {
    return null
  }

  return <AppShell>{children}</AppShell>
}