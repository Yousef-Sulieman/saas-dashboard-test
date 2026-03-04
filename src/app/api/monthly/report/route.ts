// src/app/api/monthly/report/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Papa from 'papaparse'

export const runtime = 'nodejs'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

function bad(msg: string, code = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: msg, ...extra }, { status: code })
}

export async function GET(req: NextRequest) {
  try {
    const month = req.nextUrl.searchParams.get('month') // YYYY-MM
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return bad('Missing/invalid month. Expected YYYY-MM', 400)
    }

    const authHeader = req.headers.get('authorization') || ''
    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return bad('Unauthorized (missing Bearer token)', 401)
    }

    const token = authHeader.replace(/^Bearer\s+/i, '').trim()
    if (!token) return bad('Unauthorized (empty bearer token)', 401)

    const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    })

    // verify user
    const { data: u, error: uErr } = await supabaseUser.auth.getUser()
    if (uErr || !u.user) return bad('Invalid user', 401)

    const { data, error } = await supabaseUser.rpc('mkt_monthly_close_report', {
      p_month: `${month}-01`,
    })

    if (error) return bad(error.message, 400)

    const rows = (data ?? []) as any[]
    // Convert to CSV
    const csv = Papa.unparse(rows, { quotes: false })

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="monthly_close_${month}.csv"`,
      },
    })
  } catch (e: any) {
    return bad(e?.message ?? 'Unexpected error', 500)
  }
}