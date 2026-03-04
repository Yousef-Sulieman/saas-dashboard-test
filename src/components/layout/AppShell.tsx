'use client';

import React from 'react';
import {useLocale, useTranslations} from 'next-intl';
import Header from './Header';
import Sidebar from './Sidebar';
import {usePathname, useRouter} from '../../../i18n/navigation';

export default function AppShell({children}: {children: React.ReactNode}) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const tCommon = useTranslations('common');
  const tHeader = useTranslations('header');

  const nextLocale = locale === 'en' ? 'ar' : 'en';

  function onToggleLocale() {
    router.replace(pathname, {locale: nextLocale});
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50">
        <Header
          searchPlaceholder={tCommon('search')}
          localeLabel={locale === 'en' ? tHeader('toggle_to_ar') : tHeader('toggle_to_en')}
          onToggleLocale={onToggleLocale}
        />
      
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}