import type { MasteryStatus, ReviewRating, ReviewStats, VocabEntry } from './types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_MINUTE = 60 * 1000;

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isCardDue(card: Pick<VocabEntry, 'nextReviewAt'>, now: Date = new Date()): boolean {
  const dueTs = Date.parse(card.nextReviewAt);
  if (Number.isNaN(dueTs)) return true;
  return dueTs <= now.getTime();
}

export interface SchedulePreview {
  readonly rating: ReviewRating;
  readonly nextIntervalDays: number;
  readonly label: string;
}

/**
 * Pure FSRS-inspired spaced-repetition scheduler for Again / Good / Easy ratings.
 * Updates interval, ease factor, repetitions, lapses, nextReviewAt, and mastery.
 */
export function scheduleVocabReview(
  card: VocabEntry,
  rating: ReviewRating,
  now: Date = new Date(),
): VocabEntry {
  const nowIso = now.toISOString();
  const currentEase = Number.isFinite(card.easeFactor) ? Math.max(1.3, card.easeFactor) : 2.5;
  const currentInterval = Number.isFinite(card.intervalDays) ? Math.max(0, card.intervalDays) : 0;

  let nextIntervalDays = 0;
  let nextEase = currentEase;
  let nextReps = card.repetitions;
  let nextLapses = card.lapses;
  let nextMastery: MasteryStatus = card.mastery;
  let nextReviewMs = now.getTime();

  if (rating === 'again') {
    nextIntervalDays = 0;
    nextEase = Math.max(1.3, Number((currentEase - 0.2).toFixed(2)));
    nextReps = 0;
    nextLapses = card.lapses + 1;
    nextMastery = 'learning';
    // Re-queue in 10 minutes
    nextReviewMs = now.getTime() + 10 * MS_PER_MINUTE;
  } else if (rating === 'good') {
    nextReps = card.repetitions + 1;
    if (card.repetitions === 0 || currentInterval < 1) {
      nextIntervalDays = 1;
    } else if (card.repetitions === 1) {
      nextIntervalDays = 3;
    } else {
      nextIntervalDays = Math.max(2, Math.round(currentInterval * currentEase));
    }
    nextEase = Math.min(3.0, Number((currentEase + 0.02).toFixed(2)));
    nextMastery = nextIntervalDays >= 7 && nextReps >= 2 ? 'mastered' : 'learning';
    nextReviewMs = now.getTime() + nextIntervalDays * MS_PER_DAY;
  } else {
    // 'easy'
    nextReps = card.repetitions + 1;
    if (card.repetitions === 0 || currentInterval < 1) {
      nextIntervalDays = 4;
    } else {
      nextIntervalDays = Math.max(5, Math.round(currentInterval * currentEase * 1.35));
    }
    nextEase = Math.min(3.2, Number((currentEase + 0.15).toFixed(2)));
    nextMastery = nextIntervalDays >= 7 ? 'mastered' : 'learning';
    nextReviewMs = now.getTime() + nextIntervalDays * MS_PER_DAY;
  }

  return {
    ...card,
    intervalDays: nextIntervalDays,
    easeFactor: nextEase,
    repetitions: nextReps,
    lapses: nextLapses,
    mastery: nextMastery,
    lastReviewedAt: nowIso,
    nextReviewAt: new Date(nextReviewMs).toISOString(),
    updatedAt: nowIso,
  };
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return '10m';
  if (intervalDays === 1) return '1d';
  if (intervalDays < 30) return `${intervalDays}d`;
  const months = Math.round((intervalDays / 30) * 10) / 10;
  return `${months}mo`;
}

export function previewReviewIntervals(
  card: VocabEntry,
  now: Date = new Date(),
): Record<ReviewRating, SchedulePreview> {
  const ratings: readonly ReviewRating[] = ['again', 'good', 'easy'];
  const result = {} as Record<ReviewRating, SchedulePreview>;

  for (const rating of ratings) {
    const next = scheduleVocabReview(card, rating, now);
    result[rating] = {
      rating,
      nextIntervalDays: next.intervalDays,
      label: formatIntervalLabel(next.intervalDays),
    };
  }

  return result;
}

/**
 * Update daily study streak and review counters when a flashcard is graded.
 */
export function recordReviewInStats(stats: ReviewStats, now: Date = new Date()): ReviewStats {
  const today = toLocalDateKey(now);
  const yesterdayDate = new Date(now.getTime() - MS_PER_DAY);
  const yesterday = toLocalDateKey(yesterdayDate);

  let streakDays = stats.streakDays;
  let reviewedToday = stats.reviewedToday;

  if (stats.lastReviewDate === today) {
    reviewedToday = stats.reviewedToday + 1;
    streakDays = Math.max(1, stats.streakDays);
  } else if (stats.lastReviewDate === yesterday) {
    reviewedToday = 1;
    streakDays = stats.streakDays + 1;
  } else {
    reviewedToday = 1;
    streakDays = 1;
  }

  return {
    streakDays,
    bestStreakDays: Math.max(stats.bestStreakDays, streakDays),
    reviewedToday,
    lastReviewDate: today,
    totalReviews: stats.totalReviews + 1,
  };
}

/**
 * Sort vocabulary cards for a review session: overdue first, then newest unreviewed.
 */
export function buildReviewQueue(
  vocabulary: readonly VocabEntry[],
  options: { readonly includeNotDue?: boolean; readonly now?: Date } = {},
): VocabEntry[] {
  const now = options.now ?? new Date();
  const filtered = options.includeNotDue
    ? [...vocabulary]
    : vocabulary.filter((card) => isCardDue(card, now));

  return filtered.sort((a, b) => {
    const aDue = Date.parse(a.nextReviewAt) || 0;
    const bDue = Date.parse(b.nextReviewAt) || 0;
    if (aDue !== bDue) return aDue - bDue;
    return a.createdAt.localeCompare(b.createdAt);
  });
}
