import { create } from 'zustand';
import type { Lang } from '../types';

interface I18nState {
  lang: Lang;
  numerals: 'latin' | 'arab';
  setLang: (l: Lang) => void;
  setNumerals: (n: 'latin' | 'arab') => void;
}

export const useI18nStore = create<I18nState>((set) => ({
  lang: (localStorage.getItem('formos-lang') as Lang) || 'ar',
  numerals: (localStorage.getItem('formos-numerals') as 'latin' | 'arab') || 'latin',
  setLang: (l) => {
    localStorage.setItem('formos-lang', l);
    set({ lang: l });
  },
  setNumerals: (n) => {
    localStorage.setItem('formos-numerals', n);
    set({ numerals: n });
  },
}));