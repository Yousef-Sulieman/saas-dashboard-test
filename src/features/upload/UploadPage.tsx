'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import { Card } from '../../components/ui/Card';
import { createSupabaseBrowser } from '@/lib/supabase/browser';
import { BarChart3, DollarSign, FileText, Info, UploadCloud } from 'lucide-react';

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
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr) throw sessionErr;

    const session = sessionData.session;
    if (!session) {
      router.push(`/${locale}/login`);
      return { ok: false as const };
    }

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
    if (busyKind === kind) return;

    const tempRow: UploadRow = {
      name: file.name,
      status: 'Uploading',
      date: formatNow(),
    };

    setUploads((prev) => [tempRow, ...prev]);
    setBusyKind(kind);

    try {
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
        data?.warnings && Array.isArray(data.warnings) && data.warnings.length > 0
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

  const UploadBlock: React.FC<UploadBlockProps> = ({ label, kind, accept }) => {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const isBusy = busyKind === kind;

    const Icon = kind === 'meta_spend' ? BarChart3 : DollarSign;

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
          'group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#d5c7a3]/30 bg-white p-8 text-center transition-all duration-300 hover:border-[#b59c5c] hover:bg-[#fcfbf8]',
          isBusy ? 'cursor-not-allowed opacity-70' : '',
        ].join(' ')}
        role="button"
        tabIndex={0}
      >
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2c2c54] text-white shadow-sm transition-all duration-300 group-hover:bg-[#1f1f3f]">
          <Icon size={28} strokeWidth={2.2} />
        </div>

        <h3 className="mb-1 text-sm font-semibold text-[#1a1a2e]">{label}</h3>

        <p className="text-xs text-[#2c2c54]/60">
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[#1a1a2e]">{t('upload.title')}</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <UploadBlock label={t('upload.meta_spend')} icon="" kind="meta_spend" />
        <UploadBlock label={t('upload.sales_summary')} icon="" kind="sales_summary" />
      </div>

      <Card
        title={t('upload.validation')}
        className="!rounded-2xl !border !border-[#d5c7a3]/25 !bg-white !shadow-[0_12px_30px_rgba(17,24,39,0.05)]"
      >
        <div className="space-y-4">
          {uploads.length === 0 ? (
            <div className="text-xs text-[#2c2c54]/60">{t('upload.no_uploads_yet')}</div>
          ) : (
            uploads.map((file, i) => (
              <div
                key={`${file.name}-${file.date}-${i}`}
                className="flex items-center justify-between rounded-xl border border-[#d5c7a3]/15 bg-[#fcfbf8] p-3"
              >
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d5c7a3]/20 bg-white shadow-sm">
                    <FileText size={16} className="text-[#2c2c54]" />
                  </div>

                  <div>
                    <p className="text-sm font-medium text-[#1a1a2e]">{file.name}</p>

                    <p className="text-[10px] text-[#2c2c54]/60">
                      {file.date}
                      {typeof file.rows === 'number' ? ` • ${file.rows} rows` : ''}
                      {file.message ? ` • ${file.message}` : ''}
                    </p>
                  </div>
                </div>

                <span
                  className={[
                    'rounded-full border px-2 py-1 text-[10px] font-bold',
                    file.status === 'Success'
                      ? 'border-green-100 bg-green-50 text-green-600'
                      : file.status === 'Failed'
                        ? 'border-red-100 bg-red-50 text-red-600'
                        : 'border-[#d5c7a3]/25 bg-[#e6dec5]/25 text-[#2c2c54]',
                  ].join(' ')}
                >
                  {file.status}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>

     
    </div>
  );
};