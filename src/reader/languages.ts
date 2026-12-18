import type { LanguageCode, MasteryStatus, PartOfSpeech } from './types';

export interface LanguageMeta {
  readonly code: LanguageCode;
  readonly name: string;
  readonly nativeName: string;
  readonly shortCode: string;
  readonly bcp47: string;
}

export const LANGUAGES: readonly LanguageMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', shortCode: 'EN', bcp47: 'en' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', shortCode: 'ZH', bcp47: 'zh-Hans' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', shortCode: 'JA', bcp47: 'ja' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', shortCode: 'ES', bcp47: 'es' },
  { code: 'fr', name: 'French', nativeName: 'Français', shortCode: 'FR', bcp47: 'fr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', shortCode: 'DE', bcp47: 'de' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', shortCode: 'KO', bcp47: 'ko' },
];

const LANGUAGE_MAP = new Map<LanguageCode, LanguageMeta>(
  LANGUAGES.map((lang) => [lang.code, lang]),
);

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGE_MAP.get(code) ?? LANGUAGES[0];
}

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && LANGUAGE_MAP.has(value as LanguageCode);
}

export function formatLanguagePair(source: LanguageCode, target: LanguageCode): string {
  const src = getLanguageMeta(source);
  const tgt = getLanguageMeta(target);
  return `${src.nativeName} → ${tgt.nativeName}`;
}

export function formatShortPair(source: LanguageCode, target: LanguageCode): string {
  return `${getLanguageMeta(source).shortCode} → ${getLanguageMeta(target).shortCode}`;
}

export const PARTS_OF_SPEECH: readonly PartOfSpeech[] = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'idiom',
  'phrase',
  'expression',
];

export const MASTERY_LABELS: Record<MasteryStatus, string> = {
  new: 'New',
  learning: 'Learning',
  mastered: 'Mastered',
};

export function normalizeLanguageCode(input: unknown, fallback: LanguageCode = 'en'): LanguageCode {
  if (typeof input !== 'string') return fallback;
  const trimmed = input.trim().toLowerCase();
  if (isLanguageCode(trimmed)) return trimmed;
  if (trimmed.startsWith('zh') || trimmed.includes('chinese') || trimmed.includes('中文')) return 'zh';
  if (trimmed.startsWith('ja') || trimmed.startsWith('jp') || trimmed.includes('japanese') || trimmed.includes('日本')) return 'ja';
  if (trimmed.startsWith('es') || trimmed.includes('spanish') || trimmed.includes('español')) return 'es';
  if (trimmed.startsWith('fr') || trimmed.includes('french') || trimmed.includes('français')) return 'fr';
  if (trimmed.startsWith('de') || trimmed.includes('german') || trimmed.includes('deutsch')) return 'de';
  if (trimmed.startsWith('ko') || trimmed.includes('korean') || trimmed.includes('한국')) return 'ko';
  if (trimmed.startsWith('en') || trimmed.includes('english')) return 'en';
  return fallback;
}
