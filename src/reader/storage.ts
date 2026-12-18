import {
  createInitialWorkspace,
  DEFAULT_PREFERENCES,
  DEFAULT_REVIEW_STATS,
  STARTER_ARTICLES,
} from './starter-content';
import { isLanguageCode } from './languages';
import type {
  Article,
  BilingualMode,
  ReaderPreferences,
  ReadFrogWorkspace,
  ReviewStats,
  VocabEntry,
} from './types';

export const WORKSPACE_STORAGE_KEY = 'readfrog.nimi.workspace.v1';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizePreferences(raw: unknown): ReaderPreferences {
  if (!isRecord(raw)) return { ...DEFAULT_PREFERENCES };
  const mode: BilingualMode =
    raw.bilingualMode === 'inline' ||
    raw.bilingualMode === 'split' ||
    raw.bilingualMode === 'original'
      ? raw.bilingualMode
      : DEFAULT_PREFERENCES.bilingualMode;

  const fontSize =
    typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)
      ? Math.max(14, Math.min(24, Math.round(raw.fontSize)))
      : DEFAULT_PREFERENCES.fontSize;

  const lineHeight: 1.5 | 1.75 | 2.0 =
    raw.lineHeight === 1.5 || raw.lineHeight === 1.75 || raw.lineHeight === 2.0
      ? raw.lineHeight
      : DEFAULT_PREFERENCES.lineHeight;

  return {
    bilingualMode: mode,
    hoverReveal: typeof raw.hoverReveal === 'boolean' ? raw.hoverReveal : false,
    fontSize,
    lineHeight,
    fontFamily: raw.fontFamily === 'serif' ? 'serif' : 'sans',
    colorScheme: raw.colorScheme === 'dark' ? 'dark' : 'light',
  };
}

function normalizeReviewStats(raw: unknown): ReviewStats {
  if (!isRecord(raw)) return { ...DEFAULT_REVIEW_STATS };
  return {
    streakDays:
      typeof raw.streakDays === 'number' && Number.isFinite(raw.streakDays)
        ? Math.max(0, Math.trunc(raw.streakDays))
        : 0,
    bestStreakDays:
      typeof raw.bestStreakDays === 'number' && Number.isFinite(raw.bestStreakDays)
        ? Math.max(0, Math.trunc(raw.bestStreakDays))
        : 0,
    reviewedToday:
      typeof raw.reviewedToday === 'number' && Number.isFinite(raw.reviewedToday)
        ? Math.max(0, Math.trunc(raw.reviewedToday))
        : 0,
    lastReviewDate: typeof raw.lastReviewDate === 'string' ? raw.lastReviewDate : null,
    totalReviews:
      typeof raw.totalReviews === 'number' && Number.isFinite(raw.totalReviews)
        ? Math.max(0, Math.trunc(raw.totalReviews))
        : 0,
  };
}

function isValidArticle(raw: unknown): raw is Article {
  if (!isRecord(raw)) return false;
  return (
    typeof raw.id === 'string' &&
    raw.id.length > 0 &&
    typeof raw.title === 'string' &&
    isLanguageCode(raw.sourceLang) &&
    isLanguageCode(raw.targetLang) &&
    Array.isArray(raw.paragraphs) &&
    raw.paragraphs.length > 0
  );
}

function isValidVocab(raw: unknown): raw is VocabEntry {
  if (!isRecord(raw)) return false;
  return (
    typeof raw.id === 'string' &&
    raw.id.length > 0 &&
    typeof raw.word === 'string' &&
    raw.word.trim().length > 0 &&
    typeof raw.translation === 'string' &&
    isLanguageCode(raw.language) &&
    (raw.mastery === 'new' || raw.mastery === 'learning' || raw.mastery === 'mastered')
  );
}

export function loadWorkspace(): ReadFrogWorkspace {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialWorkspace();
  }

  try {
    const rawText = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!rawText) return createInitialWorkspace();
    const parsed = JSON.parse(rawText) as unknown;
    if (!isRecord(parsed)) return createInitialWorkspace();

    const articles = Array.isArray(parsed.articles)
      ? parsed.articles.filter(isValidArticle)
      : [];
    const safeArticles = articles.length > 0 ? articles : [...STARTER_ARTICLES];

    const vocabulary = Array.isArray(parsed.vocabulary)
      ? parsed.vocabulary.filter(isValidVocab)
      : createInitialWorkspace().vocabulary;

    const requestedActiveId =
      typeof parsed.activeArticleId === 'string' ? parsed.activeArticleId : '';
    const activeArticleId = safeArticles.some((a) => a.id === requestedActiveId)
      ? requestedActiveId
      : safeArticles[0].id;

    return {
      version: 1,
      articles: safeArticles,
      activeArticleId,
      vocabulary,
      reviewStats: normalizeReviewStats(parsed.reviewStats),
      preferences: normalizePreferences(parsed.preferences),
    };
  } catch {
    return createInitialWorkspace();
  }
}

export function saveWorkspace(workspace: ReadFrogWorkspace): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore quota or private-browsing storage errors gracefully.
  }
}
