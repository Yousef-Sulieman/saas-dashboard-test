'use client';

import React from 'react';
import { Globe } from 'lucide-react';

type HeaderProps = {
  searchPlaceholder: string;
  localeLabel: string;
  onToggleLocale?: () => void;
};

export default function Header({ searchPlaceholder, localeLabel, onToggleLocale }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-20 border-b border-[#d5c7a3]/15 bg-white/85 backdrop-blur-xl">
      <div className="flex h-full items-center justify-between px-6 md:px-8">
      
        <div className="flex items-center">
          {/* <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#b59c5c]">
              NEXGEGL
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#1a1a2e]">
              Performance Dashboard
            </h2>
          </div> */}
        </div>

        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <button
            onClick={onToggleLocale}
            disabled={!onToggleLocale}
            className="group inline-flex items-center gap-2 rounded-2xl border border-[#d5c7a3]/35 bg-[#fffdfa] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-[#2c2c54] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#b59c5c] hover:bg-[#e6dec5]/25 hover:shadow-[0_10px_25px_rgba(181,156,92,0.18)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#d5c7a3]/35 bg-[#e6dec5]/20 text-[#b59c5c] transition-all duration-300 group-hover:border-[#b59c5c]/50 group-hover:bg-[#b59c5c] group-hover:text-white">
              <Globe size={15} strokeWidth={2.2} />
            </span>
            {localeLabel}
          </button>
        </div>
      </div>
    </header>
  );
}