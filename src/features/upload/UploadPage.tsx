'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import { Card } from '../../components/ui/Card';
import { createSupabaseBrowser } from '@/lib/supabase/browser'

type UploadKind = 'meta_spend' | 'sales_summary';

type UploadBlockProps = {
  label: string;
  icon: string;
  kind: UploadKind;
  accept?: string;
};

type UploadRow = {
  name: string;
  status: 'Success' | 'Failed' | 'Uploading';
  date: string;
  rows?: number;
  message?: string;
};

function formatNow() {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

// Helper: استخراج locale من المسار الحالي /en/... أو /ar/...
function getLocaleFromPath(pathname: string) {
  const seg = (pathname || '/').split('/').filter(Boolean)[0];
  return seg || 'en';
}

export const UploadPage: React.FC = () => {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const locale = getLocaleFromPath(pathname);

  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [busyKind, setBusyKind] = useState<UploadKind | null>(null);

  const endpoints = useMemo<Record<UploadKind, string>>(
    () => ({
      meta_spend: '/api/import/meta',
      sales_summary: '/api/import/sales',
    }),
    []
  );
const supabase = useMemo(() => createSupabaseBrowser(), []);
  async function ensureAuthAndTenantOrRedirect() {
    // 1) session
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr) throw sessionErr;

    const session = sessionData.session;
    if (!session) {
      router.push(`/${locale}/login`);
      return { ok: false as const };
    }

    // 2) user + tenant
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr) throw userErr;

    const user = userData.user;
    if (!user) {
      router.push(`/${locale}/login`);
      return { ok: false as const };
    }

    const tenantId = (user.user_metadata as any)?.app_tenant_id ?? null;
    if (!tenantId) {
      router.push(`/${locale}/select-tenant`);
      return { ok: false as const };
    }

    return { ok: true as const, accessToken: session.access_token };
  }

  async function uploadFile(kind: UploadKind, file: File) {
    // امنع double-click لنفس النوع
    if (busyKind === kind) return;

    // optimistic row
    const tempRow: UploadRow = {
      name: file.name,
      status: 'Uploading',
      date: formatNow(),
    };

    setUploads((prev) => [tempRow, ...prev]);
    setBusyKind(kind);

    try {
      // Auth + Tenant gate
      const gate = await ensureAuthAndTenantOrRedirect();
      if (!gate.ok) {
        setUploads((prev) => {
          const copy = [...prev];
          copy[0] = {
            ...copy[0],
            status: 'Failed',
            message: 'Auth session missing',
          };
          return copy;
        });
        return;
      }

      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(endpoints[kind], {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gate.accessToken}`,
        },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg =
          (data?.errors && Array.isArray(data.errors) && data.errors.join(', ')) ||
          data?.error ||
          'Upload failed';

        setUploads((prev) => {
          const copy = [...prev];
          copy[0] = { ...copy[0], status: 'Failed', message: msg };
          return copy;
        });
        return;
      }

      const rows = Number(data?.rows_total ?? data?.rows ?? data?.rowsTotal);
      const message =
        (data?.warnings && Array.isArray(data.warnings) && data.warnings.length > 0)
          ? `Warnings: ${data.warnings.join(', ')}`
          : (data?.message as string | undefined);

      setUploads((prev) => {
        const copy = [...prev];
        copy[0] = {
          ...copy[0],
          status: 'Success',
          rows: Number.isFinite(rows) ? rows : undefined,
          message,
        };
        return copy;
      });
    } catch (e: any) {
      setUploads((prev) => {
        const copy = [...prev];
        copy[0] = {
          ...copy[0],
          status: 'Failed',
          message: e?.message ?? 'Network error',
        };
        return copy;
      });
    } finally {
      setBusyKind(null);
    }
  }

  const UploadBlock: React.FC<UploadBlockProps> = ({ label, icon, kind, accept }) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const isBusy = busyKind === kind;

    const onPick = () => inputRef.current?.click();

    const onFileSelected = async (file?: File | null) => {
      if (!file) return;
      await uploadFile(kind, file);
      if (inputRef.current) inputRef.current.value = '';
    };

    const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] ?? null;
      await onFileSelected(file);
    };

    const onDrop = async (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const file = e.dataTransfer.files?.[0] ?? null;
      await onFileSelected(file);
    };

    const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
    };

    return (
      <div
        onClick={isBusy ? undefined : onPick}
        onDrop={isBusy ? undefined : onDrop}
        onDragOver={isBusy ? undefined : onDragOver}
        className={[
          'border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center text-center hover:border-blue-300 hover:bg-blue-50/20 transition-all cursor-pointer group',
          isBusy ? 'opacity-70 cursor-not-allowed' : '',
        ].join(' ')}
        role="button"
        tabIndex={0}
      >
        <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-2xl mb-4 group-hover:scale-110 transition-transform">
          {icon}
        </div>

        <h3 className="text-sm font-semibold text-slate-900 mb-1">{label}</h3>

        <p className="text-xs text-slate-500">
          {isBusy ? t('upload.uploading') : t('upload.drop_file')}
        </p>

        <input
          ref={inputRef}
          type="file"
          accept={accept ?? '.csv,text/csv'}
          className="hidden"
          onChange={onChange}
          disabled={isBusy}
        />
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">{t('upload.title')}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <UploadBlock label={t('upload.meta_spend')} icon="📊" kind="meta_spend" />
        <UploadBlock label={t('upload.sales_summary')} icon="💰" kind="sales_summary" />
      </div>

      <Card title={t('upload.validation')}>
        <div className="space-y-4">
          {uploads.length === 0 ? (
            <div className="text-xs text-slate-500">{t('upload.no_uploads_yet')}</div>
          ) : (
            uploads.map((file, i) => (
              <div
                key={`${file.name}-${file.date}-${i}`}
                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100"
              >
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className="p-2 bg-white rounded shadow-sm">📄</div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{file.name}</p>

                    <p className="text-[10px] text-slate-500">
                      {file.date}
                      {typeof file.rows === 'number' ? ` • ${file.rows} rows` : ''}
                      {file.message ? ` • ${file.message}` : ''}
                    </p>
                  </div>
                </div>

                <span
                  className={[
                    'text-[10px] font-bold px-2 py-1 rounded border',
                    file.status === 'Success'
                      ? 'text-green-600 bg-green-50 border-green-100'
                      : file.status === 'Failed'
                        ? 'text-red-600 bg-red-50 border-red-100'
                        : 'text-slate-700 bg-slate-100 border-slate-200',
                  ].join(' ')}
                >
                  {file.status}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-start space-x-3 rtl:space-x-reverse">
        <span className="text-blue-500 mt-0.5">ℹ️</span>
        <div>
          <h4 className="text-sm font-bold text-blue-900">{t('upload.automation_tip_title')}</h4>
          <p className="text-xs text-blue-800 mt-1">{t('upload.automation_tip_body')}</p>
        </div>
      </div>
    </div>
  );
};