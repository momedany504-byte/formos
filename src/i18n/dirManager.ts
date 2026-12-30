import type { Lang } from '../types';

/**
 * Applies dir/lang to <html> without reload. Mirrors logical-property rules:
 * all layout uses CSS logical properties (margin-inline-start etc.), so a dir
 * flip needs nothing else. Icons that must mirror read `useDir()`.
 */
export function applyDir(lang: Lang): void {
  const el = document.documentElement;
  el.dir = lang === 'ar' ? 'rtl' : 'ltr';
  el.lang = lang;
}

export function currentDir(): 'rtl' | 'ltr' {
  return document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
}