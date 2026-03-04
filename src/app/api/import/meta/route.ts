// src/app/api/import/meta/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import Papa from 'papaparse'
import { createHash, randomUUID } from 'crypto'

export const runtime = 'nodejs'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

function bad(msg: string, code = 400, extra?: any) {
  return NextResponse.json({ ok: false, error: msg, ...extra }, { status: code })
}

function sha256Hex(text: string) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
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
    if (!file) return bad('File is required. Expected FormData key = "file"', 400, { reqId })

    const text = await file.text()
    const fileHash = sha256Hex(text)

    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true })
    if (parsed.errors?.length) {
      return bad(parsed.errors[0].message, 400, { reqId })
    }

    const rowsRaw = (parsed.data as any[]) ?? []
    if (!rowsRaw.length) return bad('Empty CSV', 400, { reqId })

    // required columns حسب inv.mkt_spend_daily
    const required = ['date', 'campaign_key', 'spend_sar']
    const headers = Object.keys(rowsRaw[0] ?? {})
    const missing = required.filter((c) => !headers.includes(c))
    if (missing.length) {
      return bad(`Missing required columns: ${missing.join(', ')}`, 400, { reqId, headers })
    }

    // supabase client على JWT المستخدم (علشان tenant claim + RLS)
    const supabaseUser = createClient(SUPABASE_URL, SUPABASE_ANON, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    })

    // verify user
    const { data: userRes, error: userErr } = await supabaseUser.auth.getUser()
    const user = userRes?.user
    if (userErr || !user) return bad('Invalid user', 401, { reqId })

    const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null
    if (!tenantId) return bad('No tenant selected', 400, { reqId })

    // 1) log run (RECEIVED)
    const { data: runId, error: runErr } = await supabaseUser.rpc('mkt_log_import_run', {
      p_provider: 'meta',
      p_status: 'RECEIVED',
      p_rows_total: rowsRaw.length,
      p_file_hash_sha256: fileHash,
      p_import_type: 'meta_spend',
    })
    if (runErr) return bad(runErr.message, 400, { reqId })

    // 2) prepare rows
    const rows = rowsRaw.map((r) => ({
      date: String(r.date ?? '').slice(0, 10), // YYYY-MM-DD
      campaign_key: String(r.campaign_key ?? ''),
      spend_sar: pickNum(r.spend_sar),
      impressions: pickNum(r.impressions),
      clicks: pickNum(r.clicks),
    }))

    // 3) upsert via RPC
    const { data: upserted, error: upErr } = await supabaseUser.rpc('mkt_upsert_spend_daily', {
      p_tenant_id: tenantId,
      p_provider: 'meta',
      p_rows: rows,
    })

    if (upErr) {
      // best-effort mark FAILED
      try {
        await supabaseUser.rpc('mkt_log_import_run', {
          p_provider: 'meta',
          p_status: 'FAILED',
          p_rows_total: rowsRaw.length,
          p_file_hash_sha256: fileHash,
          p_import_type: 'meta_spend',
        })
      } catch {}

      return bad(upErr.message, 400, { reqId, run_id: runId })
    }

    // 4) mark SUCCESS
    try {
      await supabaseUser.rpc('mkt_log_import_run', {
        p_provider: 'meta',
        p_status: 'SUCCESS',
        p_rows_total: rowsRaw.length,
        p_file_hash_sha256: fileHash,
        p_import_type: 'meta_spend',
      })
    } catch {}

    return NextResponse.json({
      ok: true,
      reqId,
      run_id: runId,
      rows_total: rowsRaw.length,
      upserted: upserted ?? null,
      file_hash_sha256: fileHash,
    })
  } catch (e: any) {
    return bad(e?.message ?? 'Unexpected error', 500, { reqId })
  }
}