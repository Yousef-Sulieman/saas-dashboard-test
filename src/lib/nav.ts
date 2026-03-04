export const nav = {
  dashboard: 'dashboard',
  tickets: 'tickets',
  weekly: 'weekly',
  monthly: 'monthly',
  upload: 'upload',
} as const;

export type NavKey = keyof typeof nav;

export function withLocale(locale: string, path: string) {
  const clean = path.startsWith('/') ? path.slice(1) : path;
  return `/${locale}/${clean}`;
}