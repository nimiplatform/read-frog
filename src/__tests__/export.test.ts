import { describe, expect, it } from 'vitest';
import { exportVocabularyToAnkiTsv, exportVocabularyToCsv } from '../reader/export';
import type { VocabEntry } from '../reader/types';

const SAMPLE_ENTRIES: readonly VocabEntry[] = [
  {
    id: 'v-1',
    word: 'sobremesa',
    reading: 'so-bre-ME-sa',
    translation: 'lingering chat, "after-meal" conversation',
    contextSentence: 'Entonces comienza la sobremesa,\tdonde el café se enfría.',
    partOfSpeech: 'noun',
    language: 'es',
    targetLanguage: 'en',
    mastery: 'learning',
    notes: 'Warm cultural term\nSpain & Latin America',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
    intervalDays: 3,
    easeFactor: 2.5,
    repetitions: 2,
    lapses: 0,
    nextReviewAt: '2026-04-04T00:00:00.000Z',
  },
  {
    id: 'v-2',
    word: '留白',
    reading: 'liú bái',
    translation: 'intentional negative space',
    contextSentence: '传统园林懂得留白。',
    partOfSpeech: 'noun',
    language: 'zh',
    targetLanguage: 'en',
    mastery: 'mastered',
    createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z',
    intervalDays: 10,
    easeFactor: 2.65,
    repetitions: 3,
    lapses: 0,
    nextReviewAt: '2026-04-11T00:00:00.000Z',
  },
];

describe('CSV and Anki TSV vocabulary exporters', () => {
  it('exports RFC-4180 CSV with properly escaped quotes, commas, and newlines', () => {
    const csv = exportVocabularyToCsv(SAMPLE_ENTRIES);
    const lines = csv.split('\n');
    expect(lines[0]).toBe(
      'Word,Reading,Translation,Part of Speech,Language,Mastery,Context Sentence,Interval (Days),Next Review,Notes',
    );
    expect(csv).toContain('"lingering chat, ""after-meal"" conversation"');
    expect(csv).toContain('"Warm cultural term\nSpain & Latin America"');
    expect(csv).toContain('留白,liú bái,intentional negative space,noun,Chinese,mastered');
  });

  it('exports Anki TSV with separator headers, sanitized tabs/newlines, and hierarchical tags', () => {
    const tsv = exportVocabularyToAnkiTsv(SAMPLE_ENTRIES);
    const lines = tsv.split('\n');
    expect(lines[0]).toBe('#separator:tab');
    expect(lines[1]).toBe('#html:true');
    expect(lines[2]).toBe('#columns:Front\tBack\tContext\tPartOfSpeech\tTags');

    const row1Cols = lines[3].split('\t');
    expect(row1Cols).toHaveLength(5);
    expect(row1Cols[0]).toBe('sobremesa (so-bre-ME-sa)');
    expect(row1Cols[1]).toContain('<br><small>Warm cultural term<br>Spain & Latin America</small>');
    // Tab inside context sentence MUST be sanitized to a space so column alignment stays exact
    expect(row1Cols[2]).toBe('Entonces comienza la sobremesa, donde el café se enfría.');
    expect(row1Cols[3]).toBe('noun');
    expect(row1Cols[4]).toBe('read-frog lang::es mastery::learning pos::noun');

    const row2Cols = lines[4].split('\t');
    expect(row2Cols[0]).toBe('留白 (liú bái)');
    expect(row2Cols[4]).toBe('read-frog lang::zh mastery::mastered pos::noun');
  });
});
