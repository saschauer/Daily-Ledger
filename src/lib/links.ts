import type { Area, Task } from './api';

/** Site pages for tasks linked to an area. */
export const AREA_PAGE: Record<Area, string> = { sport: '/sport', piano: '/piano', math: '/math', maps: '/maps', italian: '/library', codeforces: '/analytics' };

/**
 * Newsletters whose newest issue has a new address every day are opened through
 * the "latest" Edge Function, which looks up the newest issue on the archive page.
 */
const LATEST: Record<string, string> = { 'morningbrew.com': 'morningbrew', 'www.morningbrew.com': 'morningbrew' };
export function openUrl(url: string) {
  try {
    const src = LATEST[new URL(url).hostname];
    if (src) return `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/latest?src=${src}`;
  } catch { /* not a URL */ }
  return url;
}
/** Where a task's title should lead: its site page if it has an area, else its link. */
export function titleTarget(t: Task): { internal?: string; external?: string } {
  if (t.area) return { internal: AREA_PAGE[t.area] };
  if (t.url) return { external: openUrl(t.url) };
  return {};
}
