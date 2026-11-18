import { Language } from '../types';
import { es } from './es';
import { eu } from './eu';
import { ka, TranslationDict } from './ka';

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  ka,
  es,
  eu,
};

export function pickLocalized<T extends Record<string, unknown>>(
  item: T,
  baseKey: string,
  lang: Language,
): string {
  const suffix = lang === 'ka' ? 'Ka' : lang === 'es' ? 'Es' : 'Eu';
  const localized = item[`${baseKey}${suffix}`];
  if (typeof localized === 'string' && localized.trim().length > 0) {
    return localized;
  }
  const fallbackKa = item[`${baseKey}Ka`];
  if (typeof fallbackKa === 'string') {
    return fallbackKa;
  }
  return '';
}

export type { TranslationDict };
