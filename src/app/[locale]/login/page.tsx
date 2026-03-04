'use client'

import { useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createSupabaseBrowser } from '@/lib/supabase/browser'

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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4">

      <div className="w-full max-w-md bg-white shadow-xl rounded-2xl p-8 border border-slate-100">

        {/* Logo / Title */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            POAS Radar
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            {mode === 'signin' ? 'تسجيل الدخول إلى حسابك' : 'إنشاء حساب جديد'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Email */}
          <div>
            <label className="text-sm text-slate-600 font-medium">
              Email
            </label>
            <input
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              className="mt-1 w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
          </div>

          {/* Password */}
          <div>
            <label className="text-sm text-slate-600 font-medium">
              Password
            </label>
            <input
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
              className="mt-1 w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
          </div>

          {/* Submit */}
          <button
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-60"
          >
            {loading ? '...' : mode === 'signin' ? 'Login' : 'Sign Up'}
          </button>

          {/* Switch mode */}
          <button
            type="button"
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            {mode === 'signin'
              ? 'Create account'
              : 'I already have an account'}
          </button>

          {/* Message */}
          {msg && (
            <div className="text-sm bg-slate-100 border border-slate-200 rounded-lg p-3 text-slate-700">
              {msg}
            </div>
          )}

        </form>

      </div>

    </div>
  )
}