import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  exportVocabularyToAnkiTsv,
  exportVocabularyToCsv,
  triggerTextDownload,
} from '../reader/export';
import {
  getLanguageMeta,
  LANGUAGES,
  MASTERY_LABELS,
  PARTS_OF_SPEECH,
} from '../reader/languages';
import { formatIntervalLabel, isCardDue } from '../reader/srs';
import type {
  LanguageCode,
  MasteryStatus,
  PartOfSpeech,
  VocabEntry,
} from '../reader/types';

interface VocabularyViewProps {
  readonly vocabulary: readonly VocabEntry[];
  readonly onUpsertVocab: (input: {
    readonly existingId?: string;
    readonly word: string;
    readonly reading?: string;
    readonly translation: string;
    readonly contextSentence: string;
    readonly partOfSpeech: PartOfSpeech;
    readonly language: LanguageCode;
    readonly targetLanguage: LanguageCode;
    readonly mastery: MasteryStatus;
  }) => void;
  readonly onUpdateMastery: (vocabId: string, mastery: MasteryStatus) => void;
  readonly onDeleteVocab: (vocabId: string) => void;
  readonly onExplainSentence: (
    sentence: string,
    sourceLang: LanguageCode,
    targetLang: LanguageCode,
  ) => void;
}

export function VocabularyView({
  vocabulary,
  onUpsertVocab,
  onUpdateMastery,
  onDeleteVocab,
  onExplainSentence,
}: VocabularyViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<'all' | LanguageCode>('all');
  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryStatus>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  // Add-word form fields
  const [newWord, setNewWord] = useState('');
  const [newReading, setNewReading] = useState('');
  const [newTranslation, setNewTranslation] = useState('');
  const [newContext, setNewContext] = useState('');
  const [newPos, setNewPos] = useState<PartOfSpeech>('noun');
  const [newLang, setNewLang] = useState<LanguageCode>('en');
  const [newTargetLang, setNewTargetLang] = useState<LanguageCode>('zh');
  const [newMastery, setNewMastery] = useState<MasteryStatus>('new');

  const stats = useMemo(() => {
    let newCount = 0;
    let learningCount = 0;
    let masteredCount = 0;
    let dueCount = 0;
    const now = new Date();
    for (const item of vocabulary) {
      if (item.mastery === 'new') newCount += 1;
      else if (item.mastery === 'learning') learningCount += 1;
      else masteredCount += 1;
      if (isCardDue(item, now)) dueCount += 1;
    }
    return { newCount, learningCount, masteredCount, dueCount };
  }, [vocabulary]);

  const availableLanguages = useMemo(() => {
    const present = new Set<LanguageCode>(vocabulary.map((v) => v.language));
    return LANGUAGES.filter((l) => present.has(l.code));
  }, [vocabulary]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocabulary.filter((item) => {
      if (languageFilter !== 'all' && item.language !== languageFilter) return false;
      if (masteryFilter !== 'all' && item.mastery !== masteryFilter) return false;
      if (q) {
        const hay = `${item.word} ${item.reading ?? ''} ${item.translation} ${item.contextSentence}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vocabulary, languageFilter, masteryFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = exportVocabularyToCsv(filtered);
    triggerTextDownload('read-frog-vocabulary.csv', csv, 'text/csv;charset=utf-8');
    setCopiedNotice(`Exported ${filtered.length} terms as CSV.`);
    setTimeout(() => setCopiedNotice(null), 3000);
  };

  const handleExportAnki = () => {
    const tsv = exportVocabularyToAnkiTsv(filtered);
    triggerTextDownload(
      'read-frog-anki-deck.tsv',
      tsv,
      'text/tab-separated-values;charset=utf-8',
    );
    setCopiedNotice(`Exported ${filtered.length} terms as Anki TSV.`);
    setTimeout(() => setCopiedNotice(null), 3000);
  };

  const handleCopyAnki = async () => {
    const tsv = exportVocabularyToAnkiTsv(filtered);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(tsv).catch(() => undefined);
    }
    setCopiedNotice(`Copied ${filtered.length} Anki TSV rows to clipboard.`);
    setTimeout(() => setCopiedNotice(null), 3000);
  };

  const handleAddWord = () => {
    if (!newWord.trim() || !newTranslation.trim()) return;
    onUpsertVocab({
      word: newWord.trim(),
      reading: newReading.trim() || undefined,
      translation: newTranslation.trim(),
      contextSentence: newContext.trim() || newWord.trim(),
      partOfSpeech: newPos,
      language: newLang,
      targetLanguage: newTargetLang,
      mastery: newMastery,
    });
    setNewWord('');
    setNewReading('');
    setNewTranslation('');
    setNewContext('');
    setShowAddForm(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      {/* Header + Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Total Saved</div>
          <div className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {vocabulary.length}
          </div>
        </div>
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">New</div>
          <div className="mt-1 text-2xl font-bold text-[var(--info-text)]">{stats.newCount}</div>
        </div>
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Learning</div>
          <div className="mt-1 text-2xl font-bold text-[var(--warm-gold-text)]">
            {stats.learningCount}
          </div>
        </div>
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-4">
          <div className="text-xs font-medium text-[var(--text-muted)]">Mastered</div>
          <div className="mt-1 text-2xl font-bold text-[var(--accent-text)]">
            {stats.masteredCount}
          </div>
        </div>
        <div className="col-span-2 rounded-2xl border bg-[var(--bg-translation)] p-4 sm:col-span-1">
          <div className="text-xs font-medium text-[var(--accent-text)]">Due for Review</div>
          <div className="mt-1 text-2xl font-bold text-[var(--accent-text)]">{stats.dueCount}</div>
        </div>
      </div>

      {/* Controls & Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search words, meanings, sentences…"
              aria-label="Search vocabulary"
              className="w-60 rounded-xl border bg-[var(--bg-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value as 'all' | LanguageCode)}
            aria-label="Filter by language"
            className="rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="all">All Languages</option>
            {availableLanguages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.nativeName})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl bg-[var(--bg-elevated)] p-0.5">
            {(['all', 'new', 'learning', 'mastered'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setMasteryFilter(status)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  masteryFilter === status
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {status === 'all' ? 'All' : MASTERY_LABELS[status]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Word</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            data-testid="readfrog-export-csv-btn"
            className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportAnki}
            data-testid="readfrog-export-anki-btn"
            className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Anki TSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyAnki()}
            className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            title="Copy Anki TSV to clipboard"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {copiedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-translation)] px-4 py-2 text-xs font-medium text-[var(--accent-text)]">
          <Check className="h-4 w-4" />
          <span>{copiedNotice}</span>
        </div>
      )}

      {/* Quick Add Form */}
      {showAddForm && (
        <div className="rounded-2xl border border-[var(--accent)]/50 bg-[var(--bg-surface)] p-4 shadow-xs">
          <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">
            Add Vocabulary Entry
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Word or idiom *"
              className="rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={newTranslation}
              onChange={(e) => setNewTranslation(e.target.value)}
              placeholder="Contextual meaning *"
              className="rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <input
              type="text"
              value={newReading}
              onChange={(e) => setNewReading(e.target.value)}
              placeholder="Reading / phonetic (optional)"
              className="rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select
              value={newLang}
              onChange={(e) => setNewLang(e.target.value as LanguageCode)}
              className="rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  From: {l.name}
                </option>
              ))}
            </select>
            <select
              value={newTargetLang}
              onChange={(e) => setNewTargetLang(e.target.value as LanguageCode)}
              className="rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  To: {l.name}
                </option>
              ))}
            </select>
            <select
              value={newPos}
              onChange={(e) => setNewPos(e.target.value as PartOfSpeech)}
              className="rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              {PARTS_OF_SPEECH.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={newMastery}
              onChange={(e) => setNewMastery(e.target.value as MasteryStatus)}
              className="rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="new">New</option>
              <option value="learning">Learning</option>
              <option value="mastered">Mastered</option>
            </select>
          </div>
          <input
            type="text"
            value={newContext}
            onChange={(e) => setNewContext(e.target.value)}
            placeholder="Contextual example sentence"
            className="mt-3 w-full rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddWord}
              className="rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              Save Term
            </button>
          </div>
        </div>
      )}

      {/* Vocabulary List */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {filtered.map((entry) => {
          const due = isCardDue(entry);
          return (
            <div
              key={entry.id}
              data-testid="readfrog-vocab-card"
              className="flex flex-col justify-between gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4 transition hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-base font-bold text-[var(--text-primary)]">
                        {entry.word}
                      </span>
                      {entry.reading && (
                        <span className="text-xs text-[var(--text-muted)]">{entry.reading}</span>
                      )}
                      <span className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--text-muted)]">
                        {entry.partOfSpeech}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[var(--text-translation)]">
                      {entry.translation}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                      {getLanguageMeta(entry.language).shortCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteVocab(entry.id)}
                      aria-label={`Delete ${entry.word}`}
                      className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-2.5 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  “{entry.contextSentence}”
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                <div className="inline-flex rounded-lg bg-[var(--bg-elevated)] p-0.5">
                  {(['new', 'learning', 'mastered'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => onUpdateMastery(entry.id, status)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                        entry.mastery === status
                          ? status === 'mastered'
                            ? 'bg-[var(--accent)] text-white'
                            : status === 'learning'
                              ? 'bg-[var(--warm-gold)] text-white'
                              : 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {MASTERY_LABELS[status]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  <span>
                    {due ? 'Due now' : `Next: ${formatIntervalLabel(entry.intervalDays)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onExplainSentence(
                        entry.contextSentence,
                        entry.language,
                        entry.targetLanguage,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Explain</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            No vocabulary entries match this filter.
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Click words while reading in the Bilingual Reader or add terms manually above.
          </p>
        </div>
      )}
    </div>
  );
}
