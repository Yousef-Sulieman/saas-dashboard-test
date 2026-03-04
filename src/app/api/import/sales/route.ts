import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Papa from 'papaparse'
import { createHash } from 'crypto'

export const runtime = 'nodejs'

function sha256Hex(text: string) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

function bad(msg: string, code = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: msg, ...extra }, { status: code })
}

export async function POST(req: NextRequest) {
  const reqId = crypto.randomUUID()

  try {
    const contentType = req.headers.get('content-type')
    const authHeader = req.headers.get('authorization')

    if (!contentType?.includes('multipart/form-data')) {
      return bad('Expected multipart/form-data', 400, { reqId, contentType })
    }

    if (!authHeader) {
      return bad('Unauthorized (missing Authorization header)', 401, { reqId })
    }

    const token = authHeader.replace(/^Bearer\s+/i, '').trim()
    if (!token) return bad('Unauthorized (empty bearer token)', 401, { reqId })

    const form = await req.formData()
    const file = form.get('file') as File | null
    if (!file) return bad('File is required (FormData key "file")', 400, { reqId })

    const text = await file.text()
    const fileHash = sha256Hex(text)

    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true })
    if (parsed.errors.length) return bad(parsed.errors[0].message, 400, { reqId })

    const rows = (parsed.data as any[]) ?? []
    if (!rows.length) return bad('Empty CSV', 400, { reqId })

    // Sales required columns
    const required = ['date', 'gross_sales', 'refunds', 'discounts']
    const headers = Object.keys(rows[0] ?? {})
    const missing = required.filter((c) => !headers.includes(c))
    if (missing.length) return bad(`Missing required columns: ${missing.join(', ')}`, 400, { reqId, headers })

    // supabase client with user JWT
    const supabaseUser = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    )

    const { data: userRes, error: userErr } = await supabaseUser.auth.getUser()
    if (userErr || !userRes.user) return bad('Invalid user', 401, { reqId })

    // ✅ Log import run via RPC (no inv schema directly)
    const { data: runId, error: rpcErr } = await supabaseUser.rpc('mkt_log_import_run', {
      p_provider: 'sales',              // أو 'salla' حسب تسميتك
      p_status: 'SUCCESS',
      p_rows_total: rows.length,
      p_file_hash_sha256: fileHash,     // ✅ مهم
      p_import_type: 'sales_summary',   // ✅ مهم (مش null)
    })

    if (rpcErr) return bad(rpcErr.message, 400, { reqId })

    return NextResponse.json({ ok: true, reqId, run_id: runId, rows_total: rows.length })
  } catch (e: any) {
    return bad(e?.message ?? 'Unexpected error', 500, { reqId })
  }
}