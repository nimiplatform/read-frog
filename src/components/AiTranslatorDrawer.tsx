import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Check,
  Info,
  Languages,
  Loader2,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { getLanguageMeta, LANGUAGES } from '../reader/languages';
import type { Article, LanguageCode } from '../reader/types';
import { SLOT_TRANSLATOR } from '../nimi/runtime';
import {
  streamBilingualTranslation,
  streamGrammarDeepDive,
  type BilingualTranslationResult,
  type ExtractedVocabItem,
  type GrammarDeepDiveResult,
} from '../nimi/translator';

export type AiDrawerMode = 'translate' | 'grammar';

const SAMPLE_TRANSLATE_PASSAGE = [
  'Learning a language through real stories keeps curiosity alive. Instead of memorizing isolated flashcards in a vacuum, every idiom arrives wrapped in rhythm, emotion, and memorable context.',
  'When you pause beside a surprising phrase and compare the original sentence with a nuanced translation, comprehension deepens naturally without breaking the joy of reading.',
].join('\n\n');

const SAMPLE_GRAMMAR_SENTENCE =
  '季節感を大切にするこの街では、珈琲の苦味さえも移ろう景色の余韻と溶け合っている。';

interface AiTranslatorDrawerProps {
  readonly open: boolean;
  readonly initialMode?: AiDrawerMode;
  readonly activeArticle: Article;
  readonly initialSentence?: string;
  readonly initialContextParagraph?: string;
  readonly initialSourceLang?: LanguageCode;
  readonly initialTargetLang?: LanguageCode;
  readonly onApplyTranslationAndVocab: (payload: {
    readonly result: BilingualTranslationResult;
    readonly sourceText: string;
    readonly updateActiveArticle: boolean;
  }) => { readonly vocabAddedCount: number; readonly articleTitle: string };
  readonly onSaveExtractedVocab: (
    items: readonly ExtractedVocabItem[],
    sourceLang: LanguageCode,
    targetLang: LanguageCode,
  ) => number;
  readonly onClose: () => void;
}

export function AiTranslatorDrawer({
  open,
  initialMode = 'translate',
  activeArticle,
  initialSentence,
  initialContextParagraph,
  initialSourceLang,
  initialTargetLang,
  onApplyTranslationAndVocab,
  onSaveExtractedVocab,
  onClose,
}: AiTranslatorDrawerProps) {
  const [mode, setMode] = useState<AiDrawerMode>(initialMode);
  const [sourceLang, setSourceLang] = useState<LanguageCode>(
    initialSourceLang ?? activeArticle.sourceLang,
  );
  const [targetLang, setTargetLang] = useState<LanguageCode>(
    initialTargetLang ?? activeArticle.targetLang,
  );
  const [inputText, setInputText] = useState('');
  const [matchesActiveArticle, setMatchesActiveArticle] = useState(false);

  const [running, setRunning] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [translationResult, setTranslationResult] =
    useState<BilingualTranslationResult | null>(null);
  const [grammarResult, setGrammarResult] = useState<GrammarDeepDiveResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setSourceLang(initialSourceLang ?? activeArticle.sourceLang);
      setTargetLang(initialTargetLang ?? activeArticle.targetLang);
      setErrorMessage(null);
      setApplyFeedback(null);

      if (initialMode === 'grammar' && initialSentence?.trim()) {
        setInputText(initialSentence.trim());
        setMatchesActiveArticle(false);
      } else {
        const activeJoined = activeArticle.paragraphs.map((p) => p.original).join('\n\n');
        setInputText(activeJoined);
        setMatchesActiveArticle(true);
      }
    } else if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setRunning(false);
    }
  }, [
    open,
    initialMode,
    initialSentence,
    initialSourceLang,
    initialTargetLang,
    activeArticle,
  ]);

  if (!open) return null;

  const cancelRunning = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  };

  const handleLoadSample = () => {
    setErrorMessage(null);
    setApplyFeedback(null);
    if (mode === 'translate') {
      setSourceLang('en');
      setTargetLang('zh');
      setInputText(SAMPLE_TRANSLATE_PASSAGE);
      setMatchesActiveArticle(false);
    } else {
      setSourceLang('ja');
      setTargetLang('en');
      setInputText(SAMPLE_GRAMMAR_SENTENCE);
      setMatchesActiveArticle(false);
    }
  };

  const handleLoadActiveArticle = () => {
    setErrorMessage(null);
    setApplyFeedback(null);
    setSourceLang(activeArticle.sourceLang);
    setTargetLang(activeArticle.targetLang);
    if (mode === 'translate') {
      setInputText(activeArticle.paragraphs.map((p) => p.original).join('\n\n'));
      setMatchesActiveArticle(true);
    } else {
      setInputText(activeArticle.paragraphs[0]?.original ?? '');
      setMatchesActiveArticle(false);
    }
  };

  const handleRunAi = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      setErrorMessage('Enter or load a passage or sentence first.');
      return;
    }

    cancelRunning();
    setErrorMessage(null);
    setApplyFeedback(null);
    setStreamPreview('');
    setRunning(true);

    const controller = new AbortController();
    abortRef.current = controller;

    if (mode === 'translate') {
      const outcome = await streamBilingualTranslation({
        request: {
          sourceText: trimmed,
          sourceLang,
          targetLang,
          articleTitle: matchesActiveArticle ? activeArticle.title : undefined,
        },
        signal: controller.signal,
        onDelta: (_chunk, accumulated) => setStreamPreview(accumulated),
      });

      if (abortRef.current === controller) abortRef.current = null;
      setRunning(false);

      if (outcome.status === 'completed') {
        setTranslationResult(outcome.data);
        setStreamPreview('');
      } else if (outcome.status === 'failed') {
        setErrorMessage(outcome.message);
      }
      // On 'connection-required' or 'canceled', exit cleanly without showing redundant errors.
      return;
    }

    const outcome = await streamGrammarDeepDive({
      request: {
        sentence: trimmed,
        sourceLang,
        targetLang,
        contextParagraph: initialContextParagraph,
      },
      signal: controller.signal,
      onDelta: (_chunk, accumulated) => setStreamPreview(accumulated),
    });

    if (abortRef.current === controller) abortRef.current = null;
    setRunning(false);

    if (outcome.status === 'completed') {
      setGrammarResult(outcome.data);
      setStreamPreview('');
    } else if (outcome.status === 'failed') {
      setErrorMessage(outcome.message);
    }
  };

  const handleApplyResults = () => {
    if (mode === 'translate' && translationResult) {
      const { vocabAddedCount, articleTitle } = onApplyTranslationAndVocab({
        result: translationResult,
        sourceText: inputText,
        updateActiveArticle: matchesActiveArticle,
      });
      setApplyFeedback(
        `Applied ${translationResult.paragraphs.length} paired paragraph(s) to “${articleTitle}” and saved ${vocabAddedCount} key vocabulary item(s).`,
      );
      return;
    }

    if (mode === 'grammar' && grammarResult && grammarResult.keyExpressions.length > 0) {
      const added = onSaveExtractedVocab(
        grammarResult.keyExpressions,
        sourceLang,
        targetLang,
      );
      setApplyFeedback(`Saved ${added} key expression(s) to your Vocabulary Bank.`);
    }
  };

  const canApply =
    (mode === 'translate' && translationResult !== null) ||
    (mode === 'grammar' && grammarResult !== null && grammarResult.keyExpressions.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="AI Bilingual Translator & Deep Explainer"
      data-testid="readfrog-ai-drawer"
    >
      <div className="flex h-full w-full max-w-xl flex-col border-l bg-[var(--bg-surface)] shadow-2xl">
        {/* Header — ONLY place <nimi-model-pill slot-id="translator"> is mounted */}
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold leading-tight text-[var(--text-primary)]">
                  AI Bilingual Translator &amp; Deep Explainer
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Paragraph translation, idiom extraction &amp; grammar nuance breakdown
                </p>
              </div>
            </div>
            <div className="pt-0.5">
              <nimi-model-pill slot-id={SLOT_TRANSLATOR}></nimi-model-pill>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Translator drawer"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* AI Informational Notice */}
        <div className="flex items-start gap-2 border-b bg-[var(--bg-elevated)] px-5 py-2 text-[11px] text-[var(--text-secondary)]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
          <span>
            AI translations and grammar notes run on demand via your configured Nimi model. Review
            extracted vocabulary before saving into long-term flashcards.
          </span>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 border-b px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              setMode('translate');
              setErrorMessage(null);
              setApplyFeedback(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'translate'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Languages className="h-3.5 w-3.5" />
            <span>Paragraph Translator &amp; Vocab</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('grammar');
              setErrorMessage(null);
              setApplyFeedback(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'grammar'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Grammar &amp; Nuance Deep-Dive</span>
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Language Pair + Quick Fill Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value as LanguageCode)}
                aria-label="Source language"
                className="rounded-lg border bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    From: {l.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[var(--text-muted)]">→</span>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value as LanguageCode)}
                aria-label="Target language"
                className="rounded-lg border bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    To: {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="readfrog-ai-sample-btn"
                onClick={handleLoadSample}
                className="rounded-lg border bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-text)] transition hover:border-[var(--accent)]"
              >
                Load Sample
              </button>
              <button
                type="button"
                onClick={handleLoadActiveArticle}
                className="rounded-lg border bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Use Active Article
              </button>
            </div>
          </div>

          {/* Input Textarea */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              {mode === 'translate'
                ? 'Source Passage (separate paragraphs with blank lines)'
                : 'Sentence for Grammar, Idiom & Register Breakdown'}
            </label>
            <textarea
              rows={mode === 'translate' ? 5 : 3}
              data-testid="readfrog-ai-input"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                setMatchesActiveArticle(false);
                setErrorMessage(null);
              }}
              placeholder={
                mode === 'translate'
                  ? 'Paste foreign text or Markdown paragraphs to translate and extract vocabulary…'
                  : 'Paste or highlight a sentence to analyze syntax, idioms, tone, and register…'
              }
              className="w-full rounded-xl border bg-[var(--bg-canvas)] p-3 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {/* Primary Action Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="readfrog-ai-translate-btn"
              disabled={running}
              onClick={() => void handleRunAi()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {mode === 'translate'
                      ? 'Translating & Extracting Vocab…'
                      : 'Analyzing Grammar & Nuance…'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {mode === 'translate'
                      ? `Translate to ${getLanguageMeta(targetLang).nativeName} & Extract Vocab`
                      : 'Analyze Grammar & Nuance'}
                  </span>
                </>
              )}
            </button>

            {running && (
              <button
                type="button"
                onClick={cancelRunning}
                className="inline-flex items-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
            )}
          </div>

          {/* Error Box */}
          {errorMessage && (
            <div
              data-testid="readfrog-ai-error"
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs text-[var(--danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Streaming Raw Preview */}
          {running && streamPreview && (
            <div className="rounded-xl border bg-[var(--bg-canvas)] p-3 text-xs font-mono leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
              {streamPreview}
            </div>
          )}

          {/* Mode 1 Completed Output: Bilingual Paragraphs + Extracted Vocabulary */}
          {mode === 'translate' && translationResult && !running && (
            <div data-testid="readfrog-ai-output" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {translationResult.title}
                </h3>
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                  {translationResult.paragraphs.length} ¶ · {translationResult.vocabulary.length}{' '}
                  vocab
                </span>
              </div>

              {translationResult.culturalNote && (
                <div className="rounded-xl border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Tone &amp; Context: </strong>
                  {translationResult.culturalNote}
                </div>
              )}

              <div className="space-y-2.5">
                {translationResult.paragraphs.map((pair, idx) => (
                  <div
                    key={pair.id || idx}
                    className="rounded-xl border bg-[var(--bg-canvas)] p-3 space-y-1.5"
                  >
                    <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                      {pair.original}
                    </p>
                    <p className="rounded-r-lg border-l-2 border-[var(--bg-translation-border)] bg-[var(--bg-translation)] px-2.5 py-1.5 text-xs leading-relaxed text-[var(--text-translation)]">
                      {pair.translation || '(Empty translation)'}
                    </p>
                  </div>
                ))}
              </div>

              {translationResult.vocabulary.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <BookMarked className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Extracted Key Idioms &amp; Vocabulary</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {translationResult.vocabulary.map((item) => (
                      <div
                        key={item.word}
                        className="rounded-xl border bg-[var(--bg-elevated)] p-2.5 text-xs"
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="font-bold text-[var(--text-primary)]">{item.word}</span>
                          <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--text-muted)]">
                            {item.partOfSpeech}
                          </span>
                        </div>
                        {item.reading && (
                          <div className="text-[11px] text-[var(--text-muted)]">{item.reading}</div>
                        )}
                        <div className="mt-1 font-medium text-[var(--text-translation)]">
                          {item.translation}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mode 2 Completed Output: Grammar & Nuance Deep-Dive */}
          {mode === 'grammar' && grammarResult && !running && (
            <div data-testid="readfrog-ai-output" className="space-y-3.5">
              <div className="rounded-xl border-l-4 border-[var(--bg-translation-border)] bg-[var(--bg-translation)] p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                  Natural Translation
                </div>
                <p className="mt-1 text-sm font-semibold text-[var(--text-translation)]">
                  {grammarResult.naturalTranslation}
                </p>
                {grammarResult.literalTranslation && (
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    <strong>Literal:</strong> {grammarResult.literalTranslation}
                  </p>
                )}
              </div>

              <div className="rounded-xl border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Tone &amp; Register: </strong>
                {grammarResult.toneAndRegister}
              </div>

              {grammarResult.grammarBreakdown.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Syntax &amp; Structure Breakdown
                  </div>
                  {grammarResult.grammarBreakdown.map((pt, idx) => (
                    <div
                      key={`${pt.segment}-${idx}`}
                      className="rounded-xl border bg-[var(--bg-canvas)] p-3 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--text-primary)]">{pt.segment}</span>
                        <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                          {pt.role}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">{pt.explanation}</p>
                    </div>
                  ))}
                </div>
              )}

              {grammarResult.culturalNuances.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Cultural Idioms &amp; Nuances
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--text-secondary)]">
                    {grammarResult.culturalNuances.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              {grammarResult.keyExpressions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Key Expressions ({grammarResult.keyExpressions.length})
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {grammarResult.keyExpressions.map((expr) => (
                      <div
                        key={expr.word}
                        className="rounded-xl border bg-[var(--bg-elevated)] p-2.5 text-xs"
                      >
                        <div className="font-bold text-[var(--text-primary)]">{expr.word}</div>
                        <div className="mt-0.5 text-[var(--text-translation)]">
                          {expr.translation}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Apply Feedback */}
          {applyFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-translation)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-text)]">
              <Check className="h-4 w-4 shrink-0" />
              <span>{applyFeedback}</span>
            </div>
          )}
        </div>

        {/* Drawer Footer with 1-Click Apply Button */}
        <div className="flex items-center justify-between gap-3 border-t px-5 py-3.5">
          <span className="text-[11px] text-[var(--text-muted)]">
            {mode === 'translate'
              ? matchesActiveArticle
                ? 'Updates active article & saves vocab'
                : 'Creates bilingual article & saves vocab'
              : 'Saves key expressions to Vocabulary Bank'}
          </span>

          <button
            type="button"
            data-testid="readfrog-ai-apply-btn"
            disabled={!canApply || running}
            onClick={handleApplyResults}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-45"
          >
            <BookMarked className="h-3.5 w-3.5" />
            <span>
              {mode === 'translate'
                ? 'Apply Translations & Save Key Vocab'
                : 'Save Key Expressions'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
