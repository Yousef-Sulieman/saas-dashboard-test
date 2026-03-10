'use client'

import { useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createSupabaseBrowser } from '@/lib/supabase/browser'
import Image from 'next/image'

export default function LoginPage() {
  const supabase = createSupabaseBrowser()
  const router = useRouter()
  const params = useParams<{ locale: string }>()
  const locale = params?.locale ?? 'en'

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    setLoading(true)

    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        setMsg('تم إنشاء الحساب. سجل دخول الآن.')
        setMode('signin')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        router.push(`/${locale}/select-tenant`)
      }
    } catch (err: any) {
      setMsg(err?.message ?? 'حدث خطأ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#1a1a2e] via-[#232344] to-[#2c2c54] px-4">
   <div className="w-full max-w-md rounded-2xl border border-[#b59c5c] bg-white/95 
      shadow-[0_20px_60px_rgba(0,0,0,0.35)] backdrop-blur-sm p-8
      transition-all duration-300
      hover:border-[#e6dec5]
      hover:shadow-[0_0_25px_rgba(181,156,92,0.45)]">
        {/* Logo / Title */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center p-4">
            <div className="rounded-2xl border border-[#d5c7a3]/25 bg-[#2c2c54] px-2  shadow-lg">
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

          <p className="mt-2 text-sm font-medium text-[#2c2c54]/75">
            {mode === 'signin' ? 'Sign in to your account' : 'Create a new account'}          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label className="text-sm font-semibold text-[#2c2c54]">
              Email
            </label>
            <input
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              className="mt-1 w-full rounded-xl border border-[#2c2c54]/15 bg-white px-4 py-3 text-[#1a1a2e] placeholder:text-[#2c2c54]/40 shadow-sm outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/40 hover:border-[#b59c5c]/50"
            />
          </div>

          {/* Password */}
          <div>
            <label className="text-sm font-semibold text-[#2c2c54]">
              Password
            </label>
            <input
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
              className="mt-1 w-full rounded-xl border border-[#2c2c54]/15 bg-white px-4 py-3 text-[#1a1a2e] placeholder:text-[#2c2c54]/40 shadow-sm outline-none transition-all duration-300 focus:border-[#b59c5c] focus:ring-2 focus:ring-[#d5c7a3]/40 hover:border-[#b59c5c]/50"
            />
          </div>

          {/* Submit */}
          <button
            disabled={loading}
            className="w-full rounded-xl bg-[#2c2c54] py-3 font-semibold text-white shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#1f1f3f] hover:shadow-[0_12px_24px_rgba(44,44,84,0.35)] focus:outline-none focus:ring-2 focus:ring-[#d5c7a3]/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? '...' : mode === 'signin' ? 'Login' : 'Sign Up'}
          </button>

          {/* Switch mode */}
          {/* <button
            type="button"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="w-full text-sm font-semibold text-[#b59c5c] transition-colors duration-300 hover:text-[#2c2c54]"
          >
            {mode === 'signin'
              ? 'Create account'
              : 'I already have an account'}
          </button> */}

          {/* Message */}
          {msg && (
            <div className="rounded-xl border border-[#d5c7a3]/40 bg-[#e6dec5]/20 p-3 text-sm text-[#2c2c54]">
              {msg}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}