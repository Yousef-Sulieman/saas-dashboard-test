import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Papa from 'papaparse'
import { createHash, randomUUID } from 'crypto'

export const runtime = 'nodejs'

function sha256Hex(text: string) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function bad(msg: string, code = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: msg, ...extra }, { status: code })
}

function pickNum(v: any) {
  if (v === null || v === undefined || v === '') return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export async function POST(req: NextRequest) {
  const reqId = randomUUID()

  try {
    const contentType = req.headers.get('content-type') || ''
    const authHeader = req.headers.get('authorization') || ''

    if (!contentType.includes('multipart/form-data')) {
      return bad('Expected multipart/form-data', 400, { reqId, contentType })
    }

    if (!authHeader.toLowerCase().startsWith('bearer ')) {
      return bad('Unauthorized (missing Bearer token)', 401, { reqId })
    }

    const token = authHeader.replace(/^Bearer\s+/i, '').trim()
    if (!token) return bad('Unauthorized (empty bearer token)', 401, { reqId })

    const form = await req.formData()
    const file = form.get('file') as File | null
    if (!file) return bad('File is required (FormData key "file")', 400, { reqId })

    const text = await file.text()
    const fileHash = sha256Hex(text)

    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true })
    if (parsed.errors?.length) {
      return bad(parsed.errors[0].message, 400, { reqId })
    }

    const rowsRaw = (parsed.data as any[]) ?? []
    if (!rowsRaw.length) return bad('Empty CSV', 400, { reqId })

    const required = ['date', 'gross_sales', 'refunds', 'discounts']
    const headers = Object.keys(rowsRaw[0] ?? {})
    const missing = required.filter((c) => !headers.includes(c))
    if (missing.length) {
      return bad(`Missing required columns: ${missing.join(', ')}`, 400, { reqId, headers })
    }

    const supabaseUser = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    )

    const { data: userRes, error: userErr } = await supabaseUser.auth.getUser()
    const user = userRes?.user
    if (userErr || !user) return bad('Invalid user', 401, { reqId })

    const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null
    if (!tenantId) return bad('No tenant selected', 400, { reqId })

    const rows = rowsRaw.map((r) => ({
      date: String(r.date ?? '').slice(0, 10),
      gross_sales: pickNum(r.gross_sales),
      refunds: pickNum(r.refunds),
      discounts: pickNum(r.discounts),
    }))

    const { data: runId, error: runErr } = await supabaseUser.rpc('mkt_log_import_run', {
      p_provider: 'sales',
      p_status: 'RECEIVED',
      p_rows_total: rows.length,
      p_file_hash_sha256: fileHash,
      p_import_type: 'sales_summary',
    })

    if (runErr) return bad(runErr.message, 400, { reqId })

    const { data: insertedCount, error: ingestErr } = await supabaseUser.rpc(
      'mkt_ingest_sales_daily',
      {
        p_rows: rows,
        p_run_id: runId,
        p_tenant_id: tenantId,
      }
    )

    if (ingestErr) {
      try {
        await supabaseUser.rpc('mkt_log_import_run', {
          p_provider: 'sales',
          p_status: 'FAILED',
          p_rows_total: rows.length,
          p_file_hash_sha256: fileHash,
          p_import_type: 'sales_summary',
        })
      } catch {}

      return bad(ingestErr.message, 400, { reqId, run_id: runId })
    }

    try {
      await supabaseUser.rpc('mkt_log_import_run', {
        p_provider: 'sales',
        p_status: 'SUCCESS',
        p_rows_total: rows.length,
        p_file_hash_sha256: fileHash,
        p_import_type: 'sales_summary',
      })
    } catch {}

    return NextResponse.json({
      ok: true,
      reqId,
      run_id: runId,
      rows_total: rows.length,
      rows_ingested: insertedCount ?? null,
      file_hash_sha256: fileHash,
    })
  } catch (e: any) {
    return bad(e?.message ?? 'Unexpected error', 500, { reqId })
  }
}