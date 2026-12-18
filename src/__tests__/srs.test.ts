import { describe, expect, it } from 'vitest';
import {
  buildReviewQueue,
  isCardDue,
  previewReviewIntervals,
  recordReviewInStats,
  scheduleVocabReview,
} from '../reader/srs';
import type { ReviewStats, VocabEntry } from '../reader/types';

function makeCard(overrides: Partial<VocabEntry> = {}): VocabEntry {
  return {
    id: 'card-1',
    word: 'cadence',
    translation: '韵律；节奏起伏',
    contextSentence: 'Notice its cadence and tone.',
    partOfSpeech: 'noun',
    language: 'en',
    targetLanguage: 'zh',
    mastery: 'new',
    createdAt: '2026-04-01T08:00:00.000Z',
    updatedAt: '2026-04-01T08:00:00.000Z',
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    lapses: 0,
    nextReviewAt: '2026-04-01T08:00:00.000Z',
    ...overrides,
  };
}

describe('spaced-repetition flashcard scheduler', () => {
  const baseNow = new Date('2026-04-10T10:00:00.000Z');

  it('schedules Good reviews across escalating intervals and graduates to mastered', () => {
    const card0 = makeCard();
    const after1 = scheduleVocabReview(card0, 'good', baseNow);
    expect(after1.intervalDays).toBe(1);
    expect(after1.repetitions).toBe(1);
    expect(after1.mastery).toBe('learning');

    const after2 = scheduleVocabReview(
      after1,
      'good',
      new Date('2026-04-11T10:00:00.000Z'),
    );
    expect(after2.intervalDays).toBe(3);
    expect(after2.repetitions).toBe(2);
    expect(after2.mastery).toBe('learning');

    const after3 = scheduleVocabReview(
      after2,
      'good',
      new Date('2026-04-14T10:00:00.000Z'),
    );
    expect(after3.intervalDays).toBeGreaterThanOrEqual(7);
    expect(after3.repetitions).toBe(3);
    expect(after3.mastery).toBe('mastered');
  });

  it('re-queues Again cards with lapse increment, reduced ease, and 10m interval', () => {
    const card = makeCard({
      intervalDays: 10,
      easeFactor: 2.5,
      repetitions: 3,
      mastery: 'mastered',
    });

    const lapsed = scheduleVocabReview(card, 'again', baseNow);
    expect(lapsed.intervalDays).toBe(0);
    expect(lapsed.repetitions).toBe(0);
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.easeFactor).toBe(2.3);
    expect(lapsed.mastery).toBe('learning');
    expect(Date.parse(lapsed.nextReviewAt) - baseNow.getTime()).toBe(10 * 60 * 1000);
  });

  it('accelerates Easy cards and exposes accurate interval previews', () => {
    const card = makeCard();
    const previews = previewReviewIntervals(card, baseNow);
    expect(previews.again.label).toBe('10m');
    expect(previews.good.label).toBe('1d');
    expect(previews.easy.label).toBe('4d');

    const afterEasy1 = scheduleVocabReview(card, 'easy', baseNow);
    expect(afterEasy1.intervalDays).toBe(4);
    expect(afterEasy1.easeFactor).toBe(2.65);

    const afterEasy2 = scheduleVocabReview(
      afterEasy1,
      'easy',
      new Date('2026-04-14T10:00:00.000Z'),
    );
    expect(afterEasy2.intervalDays).toBeGreaterThanOrEqual(10);
    expect(afterEasy2.mastery).toBe('mastered');
  });

  it('tracks consecutive-day study streaks and resets after a missed day', () => {
    let stats: ReviewStats = {
      streakDays: 0,
      bestStreakDays: 0,
      reviewedToday: 0,
      lastReviewDate: null,
      totalReviews: 0,
    };

    stats = recordReviewInStats(stats, new Date(2026, 3, 10, 9, 0));
    expect(stats.streakDays).toBe(1);
    expect(stats.reviewedToday).toBe(1);

    stats = recordReviewInStats(stats, new Date(2026, 3, 10, 14, 0));
    expect(stats.streakDays).toBe(1);
    expect(stats.reviewedToday).toBe(2);

    stats = recordReviewInStats(stats, new Date(2026, 3, 11, 10, 0));
    expect(stats.streakDays).toBe(2);
    expect(stats.bestStreakDays).toBe(2);
    expect(stats.reviewedToday).toBe(1);

    // Skip Apr 12 -> streak resets on Apr 13 while preserving bestStreakDays
    stats = recordReviewInStats(stats, new Date(2026, 3, 13, 10, 0));
    expect(stats.streakDays).toBe(1);
    expect(stats.bestStreakDays).toBe(2);
    expect(stats.totalReviews).toBe(4);
  });

  it('builds due queue with overdue cards first', () => {
    const overdue = makeCard({ id: 'overdue', nextReviewAt: '2026-04-09T00:00:00.000Z' });
    const dueSoon = makeCard({ id: 'due', nextReviewAt: '2026-04-10T09:00:00.000Z' });
    const future = makeCard({ id: 'future', nextReviewAt: '2026-04-15T00:00:00.000Z' });

    expect(isCardDue(overdue, baseNow)).toBe(true);
    expect(isCardDue(future, baseNow)).toBe(false);

    const queue = buildReviewQueue([future, dueSoon, overdue], { now: baseNow });
    expect(queue.map((c) => c.id)).toEqual(['overdue', 'due']);
  });
});
