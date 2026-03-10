'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  LayoutDashboard,
  Ticket,
  CalendarDays,
  BarChart3,
  UploadCloud,
  LogOut,
  Menu,
  X,
} from 'lucide-react'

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
  const pathname = usePathname()
  const params = useParams<{ locale: string }>()
  const locale = params?.locale ?? 'en'
  const isRtl = locale === 'ar'

  const supabase = useMemo(() => createSupabaseBrowser(), [])

  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems: { key: NavKey; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: t('dashboard'), icon: <LayoutDashboard size={18} strokeWidth={2.2} /> },
    { key: 'tickets', label: t('tickets'), icon: <Ticket size={18} strokeWidth={2.2} /> },
    { key: 'weekly', label: t('weekly'), icon: <CalendarDays size={18} strokeWidth={2.2} /> },
    { key: 'monthly', label: t('monthly'), icon: <BarChart3 size={18} strokeWidth={2.2} /> },
    { key: 'upload', label: t('upload'), icon: <UploadCloud size={18} strokeWidth={2.2} /> },
  ]

  useEffect(() => {
    let mounted = true

    const load = async () => {
      setLoading(true)

      try {
        const { data, error } = await supabase.auth.getUser()
        if (error) console.warn('[Sidebar] getUser error:', error.message)

        const user = data?.user
        if (!user) {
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

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return

      if (!session) {
        setUserInfo(null)
        setLoading(false)
        return
      }

      load()
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [supabase])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname, locale])

  useEffect(() => {
    if (!mobileOpen) return

    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = original
    }
  }, [mobileOpen])

  const handleLogout = async () => {
    try {
      setLoggingOut(true)

      sessionStorage.removeItem('tenant_selected')
      sessionStorage.removeItem('tenant_id')
      localStorage.removeItem('tenant_selected')
      localStorage.removeItem('tenant_id')

      await supabase.auth.signOut()

      setUserInfo(null)

      window.location.href = `/${locale}/login`
    } catch (error) {
      console.error('[Sidebar] logout error:', error)
      window.location.href = `/${locale}/login`
    }
  }

  const sidePositionClass = isRtl ? 'right-0' : 'left-0'
  const borderSideClass = isRtl ? 'lg:border-l' : 'lg:border-r'
  const mobileTranslateClosed = isRtl ? 'translate-x-full' : '-translate-x-full'
  const mobilePanelSide = isRtl ? 'right-0' : 'left-0'

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className={`fixed top-4 z-50 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d5c7a3]/25 bg-[#2c2c54] text-white shadow-[0_10px_25px_rgba(0,0,0,0.2)] transition-all duration-300 hover:bg-[#1f1f3f] lg:hidden ${
          isRtl ? 'right-4' : 'left-4'
        }`}
        aria-label="Open sidebar"
      >
        <Menu size={20} strokeWidth={2.2} />
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1a1a2e]/55 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={[
          'fixed top-0 z-50 flex h-screen w-[88vw] max-w-72 flex-col bg-gradient-to-b from-[#1a1a2e] via-[#232344] to-[#2c2c54] text-[#e6dec5] shadow-[10px_0_40px_rgba(0,0,0,0.18)] transition-transform duration-300 ease-out',
          mobilePanelSide,
          mobileOpen ? 'translate-x-0' : mobileTranslateClosed,
          'lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:w-72 lg:translate-x-0',
          borderSideClass,
          'border-[#d5c7a3]/10',
        ].join(' ')}
      >
        <div className="flex items-center justify-between border-b border-[#d5c7a3]/10 px-4 py-4 lg:hidden">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d5c7a3]">
              NEXGEGL
            </p>
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#d5c7a3]/15 bg-white/[0.03] text-[#e6dec5] transition-all duration-300 hover:border-[#b59c5c]/35 hover:bg-white/[0.05]"
            aria-label="Close sidebar"
          >
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>

        <div className="border-b border-[#d5c7a3]/10 px-6 py-6">
          <div className="flex items-center justify-center rounded-2xl border border-[#d5c7a3]/15 bg-white/[0.03] px-2 shadow-[0_10px_30px_rgba(0,0,0,0.18)]">
            <Image
              src="/images/NEXGEGL-White-Logo.png"
              alt="NEXGEGL Icon"
              className="h-full w-auto"
              width={100}
              height={100}
              priority
            />
          </div>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto px-4 py-6">
          {navItems.map((item) => {
            const href = withLocale(locale, nav[item.key])
            const isActive = pathname === href

            return (
              <Link
                key={item.key}
                href={href}
                className={`group flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-all duration-300 ${
                  isActive
                    ? 'border border-[#b59c5c]/40 bg-[#b59c5c]/12 text-white shadow-[0_8px_20px_rgba(181,156,92,0.18)]'
                    : 'border border-transparent text-[#e6dec5]/80 hover:border-[#d5c7a3]/15 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 ${
                    isActive
                      ? 'border-[#d5c7a3]/40 bg-[#b59c5c] text-white shadow-[0_8px_18px_rgba(181,156,92,0.28)]'
                      : 'border-[#d5c7a3]/10 bg-white/[0.03] text-[#d5c7a3] group-hover:border-[#b59c5c]/30 group-hover:bg-[#b59c5c]/10 group-hover:text-[#e6dec5]'
                  }`}
                >
                  {item.icon}
                </span>

                <span className="flex-1 truncate">{item.label}</span>

                <span
                  className={`h-2 w-2 shrink-0 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'bg-[#e6dec5] shadow-[0_0_12px_rgba(230,222,197,0.9)]'
                      : 'bg-transparent group-hover:bg-[#b59c5c]'
                  }`}
                />
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-[#d5c7a3]/10 p-4">
          {loading ? (
            <div className="rounded-2xl border border-[#d5c7a3]/10 bg-white/[0.03] p-4 text-xs text-[#e6dec5]/55">
              Loading...
            </div>
          ) : !userInfo ? (
            <div className="space-y-3 rounded-2xl border border-[#d5c7a3]/10 bg-white/[0.03] p-4">
              <div className="text-xs text-[#e6dec5]/55">Not logged in</div>
              <Link
                href={`/${locale}/login`}
                className="inline-flex text-sm font-semibold text-[#b59c5c] transition-colors hover:text-[#e6dec5]"
              >
                Go to login
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#d5c7a3]/12 bg-white/[0.04] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#d5c7a3]/30 bg-[#b59c5c] text-sm font-bold text-white shadow-[0_8px_18px_rgba(181,156,92,0.25)]">
                    {userInfo.fullName[0]?.toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {userInfo.fullName}
                    </p>
                    <p className="truncate text-xs text-[#e6dec5]/60">
                      {userInfo.tenantName ?? 'Tenant'}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="group flex w-full items-center justify-between rounded-2xl border border-[#d5c7a3]/10 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-[#e6dec5]/80 transition-all duration-300 hover:border-[#b59c5c]/35 hover:bg-[#b59c5c]/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d5c7a3]/15 bg-white/[0.03] text-[#d5c7a3] transition-all duration-300 group-hover:border-[#b59c5c]/30 group-hover:bg-[#b59c5c] group-hover:text-white">
                  <LogOut size={16} strokeWidth={2.2} />
                </span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}