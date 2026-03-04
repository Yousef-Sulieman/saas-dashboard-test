'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { createSupabaseBrowser } from '@/lib/supabase/browser'
import { nav, withLocale, NavKey } from '@/lib/nav'
import Image from 'next/image'

type UserInfo = {
  fullName: string
  email: string
  tenantName: string | null
}

export default function Sidebar() {
  const t = useTranslations('common')
  const router = useRouter()
  const params = useParams<{ locale: string }>()
  const locale = params?.locale ?? 'en'

  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)

  const navItems: { key: NavKey; label: string; icon: string }[] = [
    { key: 'dashboard', label: t('dashboard'), icon: '📊' },
    { key: 'tickets', label: t('tickets'), icon: '🎟️' },
    { key: 'weekly', label: t('weekly'), icon: '📅' },
    { key: 'monthly', label: t('monthly'), icon: '📈' },
    { key: 'upload', label: t('upload'), icon: '☁️' },
  ]

  useEffect(() => {
    let mounted = true
    const supabase = createSupabaseBrowser()

    const load = async () => {
      setLoading(true)
      try {
        const { data, error } = await supabase.auth.getUser()
        if (error) console.warn('[Sidebar] getUser error:', error.message)

        const user = data?.user
        if (!user) {
          // مفيش Session -> اعرض Guest بدل Loading للأبد
          if (mounted) setUserInfo(null)
          return
        }

        const fullName =
          (user.user_metadata as any)?.full_name ||
          user.email ||
          'User'

        const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null

        let tenantName: string | null = null
        if (tenantId) {
          const { data: tenant, error: tErr } = await supabase
            .from('tenants')
            .select('name')
            .eq('id', tenantId)
            .single()

          if (tErr) {
            // لو RLS مانع، هتلاقي error هنا
            console.warn('[Sidebar] tenants select error:', tErr.message)
          } else {
            tenantName = tenant?.name ?? null
          }
        }

        if (mounted) {
          setUserInfo({
            fullName,
            email: user.email ?? '',
            tenantName,
          })
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()

    return () => {
      mounted = false
    }
  }, [])

  const handleLogout = async () => {
    const supabase = createSupabaseBrowser()
    await supabase.auth.signOut()
    router.push(`/${locale}/login`)
  }

  return (
    <aside className="w-62 bg-slate-900 text-slate-300 flex flex-col h-full">
      <div className="p-6 flex items-center justify-center space-x-3 rtl:space-x-reverse">
          <Image
          src="/images/NEXGEGL-White-Logo.png"
          alt="NEXGEGL Icon"
          className="h-full w-auto "
          width={100}
          height={100}
          priority
        />
      </div>

      <nav className="flex-1 px-6 space-y-1 mt-6">
        {navItems.map((item) => (
          <Link
            key={item.key}
            href={withLocale(locale, nav[item.key])}
            className="w-full flex items-center px-4 py-2.5 text-sm font-bold rounded-lg transition-colors hover:bg-slate-800 hover:text-white"
          >
            <span className="me-3">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        {loading ? (
          <div className="text-xs text-slate-500">Loading...</div>
        ) : !userInfo ? (
          <div className="space-y-2">
            <div className="text-xs text-slate-500">Not logged in</div>
            <Link
              href={`/${locale}/login`}
              className="text-sm text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              Go to login
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center p-2 rounded-lg bg-slate-800/50">
              <div className="w-8 h-8 rounded-full bg-slate-600 me-3 flex items-center justify-center text-white text-sm font-bold">
                {userInfo.fullName[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white truncate">
                  {userInfo.fullName}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {userInfo.tenantName ?? 'Tenant'}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="w-full text-sm text-red-400 hover:text-red-300 transition-colors text-end cursor-pointer"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}