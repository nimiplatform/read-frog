import { getLanguageMeta } from './languages';
import type { VocabEntry } from './types';

function escapeCsvCell(value: string): string {
  const cleaned = value.replace(/\r\n?/g, '\n');
  if (/[",\n]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

function escapeTsvCell(value: string): string {
  return value.replace(/\t/g, ' ').replace(/\r?\n/g, '<br>').trim();
}

/**
 * Export vocabulary entries to RFC-4180 compliant CSV.
 */
export function exportVocabularyToCsv(entries: readonly VocabEntry[]): string {
  const headers = [
    'Word',
    'Reading',
    'Translation',
    'Part of Speech',
    'Language',
    'Mastery',
    'Context Sentence',
    'Interval (Days)',
    'Next Review',
    'Notes',
  ];

  const rows = entries.map((entry) => [
    entry.word,
    entry.reading ?? '',
    entry.translation,
    entry.partOfSpeech,
    getLanguageMeta(entry.language).name,
    entry.mastery,
    entry.contextSentence,
    String(entry.intervalDays),
    entry.nextReviewAt,
    entry.notes ?? '',
  ]);

  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
}

/**
 * Export vocabulary entries to Anki-ready Tab-Separated Values (TSV).
 * Columns: Front | Back | Context Sentence | Part of Speech | Tags
 * Includes Anki `#separator:tab` and `#html:true` metadata headers.
 */
export function exportVocabularyToAnkiTsv(entries: readonly VocabEntry[]): string {
  const headerLines = [
    '#separator:tab',
    '#html:true',
    '#columns:Front\tBack\tContext\tPartOfSpeech\tTags',
  ];

  const lines = entries.map((entry) => {
    const front = entry.reading
      ? `${entry.word} (${entry.reading})`
      : entry.word;
    const back = entry.notes
      ? `${entry.translation}<br><small>${entry.notes}</small>`
      : entry.translation;
    const tags = [
      'read-frog',
      `lang::${entry.language}`,
      `mastery::${entry.mastery}`,
      `pos::${entry.partOfSpeech}`,
    ].join(' ');

    return [
      escapeTsvCell(front),
      escapeTsvCell(back),
      escapeTsvCell(entry.contextSentence),
      escapeTsvCell(entry.partOfSpeech),
      escapeTsvCell(tags),
    ].join('\t');
  });

  return [...headerLines, ...lines].join('\n');
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
