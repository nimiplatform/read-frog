import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Flame,
  Layers,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { getLanguageMeta, LANGUAGES, MASTERY_LABELS } from '../reader/languages';
import {
  buildReviewQueue,
  isCardDue,
  previewReviewIntervals,
} from '../reader/srs';
import type {
  LanguageCode,
  ReviewRating,
  ReviewStats,
  VocabEntry,
} from '../reader/types';

interface FlashcardsViewProps {
  readonly vocabulary: readonly VocabEntry[];
  readonly reviewStats: ReviewStats;
  readonly onRateCard: (vocabId: string, rating: ReviewRating) => void;
  readonly onGoToReader: () => void;
}

export function FlashcardsView({
  vocabulary,
  reviewStats,
  onRateCard,
  onGoToReader,
}: FlashcardsViewProps) {
  const [deckLang, setDeckLang] = useState<'all' | LanguageCode>('all');
  const [practiceAll, setPracticeAll] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [hideTermInContext, setHideTermInContext] = useState(true);
  const [sessionReviewedIds, setSessionReviewedIds] = useState<readonly string[]>([]);
  const [sessionAgainCount, setSessionAgainCount] = useState(0);
  const [sessionGoodEasyCount, setSessionGoodEasyCount] = useState(0);

  const deckLanguages = useMemo(() => {
    const present = new Set<LanguageCode>(vocabulary.map((v) => v.language));
    return LANGUAGES.filter((l) => present.has(l.code));
  }, [vocabulary]);

  const langFilteredVocab = useMemo(
    () =>
      deckLang === 'all'
        ? vocabulary
        : vocabulary.filter((entry) => entry.language === deckLang),
    [vocabulary, deckLang],
  );

  const dueCount = useMemo(() => {
    const now = new Date();
    return langFilteredVocab.filter((v) => isCardDue(v, now)).length;
  }, [langFilteredVocab]);

  const masteredCount = useMemo(
    () => langFilteredVocab.filter((v) => v.mastery === 'mastered').length,
    [langFilteredVocab],
  );

  const queue = useMemo(() => {
    const base = buildReviewQueue(langFilteredVocab, { includeNotDue: practiceAll });
    if (!practiceAll) return base;
    return base.filter((card) => !sessionReviewedIds.includes(card.id));
  }, [langFilteredVocab, practiceAll, sessionReviewedIds]);

  const currentCard = queue[0] ?? null;

  const intervalPreviews = useMemo(
    () => (currentCard ? previewReviewIntervals(currentCard) : null),
    [currentCard],
  );

  const handleGrade = useCallback(
    (rating: ReviewRating) => {
      if (!currentCard) return;
      onRateCard(currentCard.id, rating);
      setFlipped(false);
      if (rating === 'again') {
        setSessionAgainCount((c) => c + 1);
      } else {
        setSessionGoodEasyCount((c) => c + 1);
        if (practiceAll) {
          setSessionReviewedIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id],
          );
        }
      }
    },
    [currentCard, onRateCard, practiceAll],
  );

  // Keyboard shortcuts: Space to flip, 1=Again, 2=Good, 3=Easy
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (!currentCard) return;
      if (event.code === 'Space' && !flipped) {
        event.preventDefault();
        setFlipped(true);
      } else if (flipped && event.key === '1') {
        event.preventDefault();
        handleGrade('again');
      } else if (flipped && event.key === '2') {
        event.preventDefault();
        handleGrade('good');
      } else if (flipped && event.key === '3') {
        event.preventDefault();
        handleGrade('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, flipped, handleGrade]);

  const maskedContext = useMemo(() => {
    if (!currentCard) return '';
    if (!hideTermInContext || flipped) return currentCard.contextSentence;
    const escaped = currentCard.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      return currentCard.contextSentence.replace(new RegExp(escaped, 'gi'), '_____');
    } catch {
      return currentCard.contextSentence;
    }
  }, [currentCard, hideTermInContext, flipped]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      {/* Spaced-Repetition Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--warm-gold-soft)] text-[var(--warm-gold)]">
            <Flame className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">Study Streak</div>
            <div
              data-testid="readfrog-streak-days"
              className="text-xl font-bold text-[var(--text-primary)]"
            >
              {reviewStats.streakDays}d
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">Due Queue</div>
            <div className="text-xl font-bold text-[var(--text-primary)]">{dueCount}</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--info-soft)] text-[var(--info-text)]">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">Reviewed Today</div>
            <div className="text-xl font-bold text-[var(--text-primary)]">
              {reviewStats.reviewedToday}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Trophy className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">Mastered</div>
            <div className="text-xl font-bold text-[var(--text-primary)]">{masteredCount}</div>
          </div>
        </div>
      </div>

      {/* Deck Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deckLang}
            onChange={(e) => {
              setDeckLang(e.target.value as 'all' | LanguageCode);
              setFlipped(false);
              setSessionReviewedIds([]);
            }}
            aria-label="Filter flashcard language"
            className="rounded-xl border bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <option value="all">All Languages ({vocabulary.length})</option>
            {deckLanguages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setHideTermInContext((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              hideTermInContext
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Cloze Context: {hideTermInContext ? 'On' : 'Off'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span>
            {queue.length} card{queue.length === 1 ? '' : 's'} remaining
          </span>
          {!practiceAll && langFilteredVocab.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPracticeAll(true);
                setSessionReviewedIds([]);
                setFlipped(false);
              }}
              className="rounded-lg border bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Practice All Cards
            </button>
          )}
          {practiceAll && (
            <button
              type="button"
              onClick={() => {
                setPracticeAll(false);
                setSessionReviewedIds([]);
                setFlipped(false);
              }}
              className="rounded-lg border bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent-text)]"
            >
              Back to Due Only
            </button>
          )}
        </div>
      </div>

      {/* Active Flashcard */}
      {currentCard ? (
        <div
          data-testid="readfrog-flashcard"
          className="rounded-3xl border bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                {getLanguageMeta(currentCard.language).nativeName} →{' '}
                {getLanguageMeta(currentCard.targetLanguage).nativeName}
              </span>
              <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium uppercase text-[var(--text-muted)]">
                {currentCard.partOfSpeech}
              </span>
              <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                {MASTERY_LABELS[currentCard.mastery]}
              </span>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Reps: {currentCard.repetitions} · Ease: {currentCard.easeFactor.toFixed(2)}
            </span>
          </div>

          {/* Front prompt */}
          <div className="py-6 text-center">
            <div className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              {currentCard.word}
            </div>
            {flipped && currentCard.reading && (
              <div className="mt-2 text-sm font-medium text-[var(--text-muted)]">
                {currentCard.reading}
              </div>
            )}
            <p className="mx-auto mt-5 max-w-2xl rounded-2xl bg-[var(--bg-canvas)] px-5 py-3.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              “{maskedContext}”
            </p>
          </div>

          {/* Back Answer Reveal */}
          {!flipped ? (
            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                data-testid="readfrog-flip-card-btn"
                onClick={() => setFlipped(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)]"
              >
                <Sparkles className="h-4 w-4" />
                <span>Show Answer</span>
              </button>
              <span className="text-[11px] text-[var(--text-muted)]">
                Press Space to flip · Keys 1 / 2 / 3 to rate
              </span>
            </div>
          ) : (
            <div className="mt-4 space-y-5 border-t pt-5">
              <div className="rounded-2xl border-l-4 border-[var(--bg-translation-border)] bg-[var(--bg-translation)] px-5 py-4 text-center">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                  Contextual Meaning
                </div>
                <div className="mt-1 text-xl font-bold text-[var(--text-translation)]">
                  {currentCard.translation}
                </div>
                {currentCard.notes && (
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">{currentCard.notes}</p>
                )}
              </div>

              {intervalPreviews && (
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    data-testid="readfrog-rate-again"
                    onClick={() => handleGrade('again')}
                    className="flex flex-col items-center rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger-soft)]/60 px-4 py-3 text-center transition hover:bg-[var(--danger-soft)]"
                  >
                    <span className="text-sm font-bold text-[var(--danger)]">Again</span>
                    <span className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {intervalPreviews.again.label} · [1]
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="readfrog-rate-good"
                    onClick={() => handleGrade('good')}
                    className="flex flex-col items-center rounded-2xl border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-4 py-3 text-center transition hover:bg-[var(--accent)] hover:text-white"
                  >
                    <span className="text-sm font-bold text-[var(--accent-text)]">Good</span>
                    <span className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {intervalPreviews.good.label} · [2]
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="readfrog-rate-easy"
                    onClick={() => handleGrade('easy')}
                    className="flex flex-col items-center rounded-2xl border border-[var(--warm-gold)]/50 bg-[var(--warm-gold-soft)] px-4 py-3 text-center transition hover:opacity-90"
                  >
                    <span className="text-sm font-bold text-[var(--warm-gold-text)]">Easy</span>
                    <span className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {intervalPreviews.easy.label} · [3]
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border bg-[var(--bg-surface)] px-6 py-12 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Trophy className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-[var(--text-primary)]">
            {langFilteredVocab.length === 0
              ? 'No vocabulary cards yet'
              : 'All due flashcards reviewed!'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-muted)]">
            {langFilteredVocab.length === 0
              ? 'Click words in the Bilingual Reader to add them to your Vocabulary Bank and start spaced-repetition reviews.'
              : `Great rhythm! Session score: ${sessionGoodEasyCount} recalled, ${sessionAgainCount} re-queued.`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {langFilteredVocab.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPracticeAll(true);
                  setSessionReviewedIds([]);
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Practice All Cards Again</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToReader}
              className="rounded-xl border bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Return to Bilingual Reader
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
