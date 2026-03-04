'use client';

import React from 'react';
import { LocaleSwitcher } from './LocaleSwitcher';

type HeaderProps = {
  searchPlaceholder: string;
  localeLabel: string;
  onToggleLocale?: () => void;
};

export default function Header({searchPlaceholder, localeLabel, onToggleLocale}: HeaderProps) {
  return (
<header className="h-16 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-30">

  {/* الجزء الشمال (أو البداية) */}
  <div />

  {/* الجزء اليمين (أو النهاية) */}
  <div className="flex items-center space-x-4 rtl:space-x-reverse">
    <button
      onClick={onToggleLocale}
      disabled={!onToggleLocale}
      className="px-3 py-1 text-xs font-bold uppercase bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {localeLabel}
    </button>
  </div>

</header>
  );
}