// src/lib/supabase/server.ts
import 'server-only'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * ✅ Server Components ONLY
 * Read cookies فقط
 */
export function createSupabaseServerComponent() {
  const cookieStore = cookies()

  return createServerClient(url, anon, {
    cookies: {
      get(name: string) {
        // ✅ robust: supports both Next cookieStore and plain object
        const c: any = cookieStore as any

        if (c?.get) return c.get(name)?.value

        // fallback لو رجع object عادي
        const v = c?.[name]
        return typeof v === 'string' ? v : undefined
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  })
}
/**
 * ✅ Route Handlers / Server Actions ONLY
 * مسموح تعديل cookies هنا
 */
export function createSupabaseRouteHandler() {
  const cookieStore = cookies() as any

  return createServerClient(url, anon, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value
      },
      set(name: string, value: string, options: any) {
        cookieStore.set({ name, value, ...options })
      },
      remove(name: string, options: any) {
        try {
          cookieStore.delete(name)
        } catch {
          cookieStore.set({ name, value: '', ...options, maxAge: 0 })
        }
      },
    },
  })
}