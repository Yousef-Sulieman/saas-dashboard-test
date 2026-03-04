'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useLocale } from 'next-intl';

export function LocaleSwitcher() {
  const locale = useLocale(); // 'en' | 'ar'
  const pathname = usePathname();

  // pathname شكله: /en/dashboard
  // هنبدّل أول segment بس
  const nextLocale = locale === 'en' ? 'ar' : 'en';
  const nextPath = pathname.replace(`/${locale}`, `/${nextLocale}`);

  return (
    <Link
      href={nextPath}
      className="px-3 py-1 text-xs font-bold uppercase bg-slate-100 text-slate-700 rounded hover:bg-slate-200 transition-colors"
    >
      {nextLocale === 'ar' ? 'العربية' : 'EN'}
    </Link>
  );
}