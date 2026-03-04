export const routing = {
  locales: ['en', 'ar'] as const,
  defaultLocale: 'en' as const
};

export type AppLocale = (typeof routing.locales)[number];

export function isValidLocale(locale: string): locale is AppLocale {
  return (routing.locales as readonly string[]).includes(locale);
}