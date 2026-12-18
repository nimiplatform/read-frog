import { useMemo, useState, type ChangeEvent } from 'react';
import {
  BookOpen,
  BookmarkCheck,
  Columns2,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Languages,
  Minus,
  Plus,
  Rows3,
  Search,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  formatShortPair,
  getLanguageMeta,
  LANGUAGES,
  MASTERY_LABELS,
  PARTS_OF_SPEECH,
} from '../reader/languages';
import { lookupGlossaryHint } from '../reader/starter-content';
import {
  extractSentenceAtOffset,
  inferTitleFromContent,
  normalizeTermKey,
  parseMarkdownOrTextToParagraphs,
  tokenizeParagraph,
} from '../reader/tokenizer';
import type {
  Article,
  BilingualMode,
  LanguageCode,
  MasteryStatus,
  ParagraphPair,
  PartOfSpeech,
  ReaderPreferences,
  VocabEntry,
} from '../reader/types';

interface SelectedWordState {
  readonly word: string;
  readonly normalized: string;
  readonly paragraphId: string;
  readonly contextSentence: string;
  readonly reading: string;
  readonly translation: string;
  readonly partOfSpeech: PartOfSpeech;
  readonly mastery: MasteryStatus;
  readonly existingId?: string;
}

interface ReaderViewProps {
  readonly articles: readonly Article[];
  readonly activeArticle: Article;
  readonly vocabulary: readonly VocabEntry[];
  readonly preferences: ReaderPreferences;
  readonly onSelectArticle: (articleId: string) => void;
  readonly onImportArticle: (article: Article) => void;
  readonly onDeleteArticle: (articleId: string) => void;
  readonly onUpdatePreferences: (patch: Partial<ReaderPreferences>) => void;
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
    readonly articleId?: string;
  }) => void;
  readonly onDeleteVocab: (vocabId: string) => void;
  readonly onOpenAiTranslate: (article: Article) => void;
  readonly onOpenAiGrammar: (sentence: string, paragraph: string, article: Article) => void;
}

export function ReaderView({
  articles,
  activeArticle,
  vocabulary,
  preferences,
  onSelectArticle,
  onImportArticle,
  onDeleteArticle,
  onUpdatePreferences,
  onUpsertVocab,
  onDeleteVocab,
  onOpenAiTranslate,
  onOpenAiGrammar,
}: ReaderViewProps) {
  const [libraryFilter, setLibraryFilter] = useState<'all' | LanguageCode>('all');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [selectedWord, setSelectedWord] = useState<SelectedWordState | null>(null);
  const [pinnedRevealId, setPinnedRevealId] = useState<string | null>(null);
  const [selectionHint, setSelectionHint] = useState<{
    readonly text: string;
    readonly paragraphId: string;
    readonly sentence: string;
  } | null>(null);

  // Import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState('');
  const [importSourceLang, setImportSourceLang] = useState<LanguageCode>('en');
  const [importTargetLang, setImportTargetLang] = useState<LanguageCode>('zh');
  const [importBody, setImportBody] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  // Build lookup of saved terms in the current article's source language
  const savedByNormalized = useMemo(() => {
    const map = new Map<string, VocabEntry>();
    for (const entry of vocabulary) {
      if (entry.language === activeArticle.sourceLang) {
        map.set(normalizeTermKey(entry.word, entry.language), entry);
      }
    }
    return map;
  }, [vocabulary, activeArticle.sourceLang]);

  const knownTermsForTokenizer = useMemo(() => {
    const set = new Set<string>();
    for (const key of savedByNormalized.keys()) {
      set.add(key);
    }
    for (const entry of vocabulary) {
      if (entry.language === activeArticle.sourceLang) {
        set.add(entry.word.trim());
      }
    }
    // Include starter glossary words so CJK/Japanese terms tokenize cleanly as whole compounds
    if (activeArticle.sourceLang === 'zh' || activeArticle.sourceLang === 'ja') {
      const cjkHints = [
        '路地裏', '喫茶店', '老舗', '丁寧', '季節感', '余韻', '珈琲', '静けさ', '束の間', '町家',
        '烟雨', '雅致', '留白', '意境', '从容', '定力', '喧嚣', '青石板', '白墙黛瓦', '水墨画',
      ];
      for (const term of cjkHints) set.add(term);
    }
    return set;
  }, [savedByNormalized, vocabulary, activeArticle.sourceLang]);

  const filteredArticles = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return articles.filter((art) => {
      if (libraryFilter !== 'all' && art.sourceLang !== libraryFilter) return false;
      if (q) {
        const hay = `${art.title} ${art.subtitle ?? ''} ${art.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, libraryFilter, libraryQuery]);

  const translatedParagraphCount = useMemo(
    () => activeArticle.paragraphs.filter((p) => p.translation.trim().length > 0).length,
    [activeArticle.paragraphs],
  );

  const openInspectorForTerm = (
    rawWord: string,
    paragraph: ParagraphPair,
    offsetInParagraph: number,
  ) => {
    const normalized = normalizeTermKey(rawWord, activeArticle.sourceLang);
    if (!normalized) return;

    const existing = savedByNormalized.get(normalized);
    const hint = lookupGlossaryHint(normalized, activeArticle.sourceLang);
    const sentence = extractSentenceAtOffset(paragraph.original, offsetInParagraph);

    setSelectedWord({
      word: existing?.word ?? rawWord.trim(),
      normalized,
      paragraphId: paragraph.id,
      contextSentence: existing?.contextSentence || sentence,
      reading: existing?.reading ?? hint?.reading ?? '',
      translation: existing?.translation ?? hint?.translation ?? '',
      partOfSpeech: existing?.partOfSpeech ?? hint?.partOfSpeech ?? 'phrase',
      mastery: existing?.mastery ?? 'new',
      existingId: existing?.id,
    });
    setSelectionHint(null);
  };

  const handleParagraphMouseUp = (paragraph: ParagraphPair) => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection();
    const picked = sel?.toString().trim() ?? '';
    if (!picked || picked.length < 2 || picked.length > 90) {
      setSelectionHint(null);
      return;
    }
    // Only offer multi-word / custom phrase capture when it's longer than a trivial click
    if (picked.includes(' ') || activeArticle.sourceLang === 'zh' || activeArticle.sourceLang === 'ja') {
      const idx = paragraph.original.indexOf(picked);
      const sentence = extractSentenceAtOffset(paragraph.original, idx >= 0 ? idx : 0);
      setSelectionHint({
        text: picked,
        paragraphId: paragraph.id,
        sentence,
      });
    }
  };

  const handleSaveSelectedWord = () => {
    if (!selectedWord) return;
    const cleanWord = selectedWord.word.trim();
    const cleanTranslation = selectedWord.translation.trim() || '(Needs translation)';
    if (!cleanWord) return;

    onUpsertVocab({
      existingId: selectedWord.existingId,
      word: cleanWord,
      reading: selectedWord.reading.trim() || undefined,
      translation: cleanTranslation,
      contextSentence: selectedWord.contextSentence.trim(),
      partOfSpeech: selectedWord.partOfSpeech,
      language: activeArticle.sourceLang,
      targetLanguage: activeArticle.targetLang,
      mastery: selectedWord.mastery,
      articleId: activeArticle.id,
    });
    setSelectedWord(null);
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportBody(content);
      if (!importTitle.trim()) {
        setImportTitle(file.name.replace(/\.(md|markdown|txt)$/i, ''));
      }
      setImportError(null);
    };
    reader.readAsText(file);
  };

  const handleCreateArticle = () => {
    const paragraphs = parseMarkdownOrTextToParagraphs(importBody, `custom-${Date.now()}`);
    if (paragraphs.length === 0) {
      setImportError('Paste at least one paragraph of text or Markdown to import.');
      return;
    }

    const nowIso = new Date().toISOString();
    const title = importTitle.trim() || inferTitleFromContent(importBody, 'Imported Reading');
    const newArticle: Article = {
      id: `article-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      subtitle: 'Imported custom reading',
      author: 'Personal Library',
      sourceLang: importSourceLang,
      targetLang: importTargetLang,
      difficulty: 'Intermediate',
      tags: ['Imported'],
      paragraphs,
      isSeeded: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onImportArticle(newArticle);
    setImportOpen(false);
    setImportTitle('');
    setImportBody('');
    setImportError(null);
    setSelectedWord(null);
  };

  const cycleLineHeight = () => {
    const order: readonly (1.5 | 1.75 | 2.0)[] = [1.5, 1.75, 2.0];
    const next = order[(order.indexOf(preferences.lineHeight) + 1) % order.length];
    onUpdatePreferences({ lineHeight: next });
  };

  const setMode = (bilingualMode: BilingualMode) => {
    onUpdatePreferences({ bilingualMode });
  };

  const readingFontClass =
    preferences.fontFamily === 'serif' ? 'rf-reading-serif' : 'rf-reading-sans';

  const renderClickableParagraph = (paragraph: ParagraphPair) => {
    const tokens = tokenizeParagraph(
      paragraph.original,
      activeArticle.sourceLang,
      knownTermsForTokenizer,
    );

    return (
      <p
        lang={getLanguageMeta(activeArticle.sourceLang).bcp47}
        onMouseUp={() => handleParagraphMouseUp(paragraph)}
        className={`${readingFontClass} text-[var(--text-primary)]`}
        style={{
          fontSize: `${preferences.fontSize}px`,
          lineHeight: preferences.lineHeight,
        }}
      >
        {tokens.map((tok, i) => {
          if (!tok.isWord) {
            return <span key={`${paragraph.id}-t-${i}`}>{tok.text}</span>;
          }
          const isSaved = savedByNormalized.has(tok.normalized);
          const isSelected =
            selectedWord?.paragraphId === paragraph.id &&
            selectedWord?.normalized === tok.normalized;
          return (
            <span
              key={`${paragraph.id}-t-${i}`}
              role="button"
              tabIndex={0}
              data-word={tok.normalized}
              data-saved={isSaved ? 'true' : 'false'}
              onClick={() => openInspectorForTerm(tok.text, paragraph, tok.start)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openInspectorForTerm(tok.text, paragraph, tok.start);
                }
              }}
              title={
                isSaved
                  ? `${savedByNormalized.get(tok.normalized)?.translation ?? 'Saved'} (click to edit)`
                  : 'Click to inspect & save to Vocabulary Bank'
              }
              className={`rf-word-token ${isSaved ? 'rf-word-saved' : ''} ${
                isSelected ? 'rf-word-active' : ''
              }`}
            >
              {tok.text}
            </span>
          );
        })}
      </p>
    );
  };

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-[290px_minmax(0,1fr)]">
      {/* Left Sidebar: Article Library */}
      <aside className="flex flex-col gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4 shadow-xs lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Article Library</h2>
            <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
              {articles.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            data-testid="readfrog-import-article-btn"
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
        </div>

        {/* Library search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={libraryQuery}
            onChange={(e) => setLibraryQuery(e.target.value)}
            placeholder="Filter articles…"
            aria-label="Filter articles"
            className="w-full rounded-lg border bg-[var(--bg-canvas)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Language filter pills */}
        <div className="flex flex-wrap gap-1">
          {(['all', 'en', 'ja', 'es', 'zh'] as const).map((code) => {
            const active = libraryFilter === code;
            const label = code === 'all' ? 'All' : getLanguageMeta(code).shortCode;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setLibraryFilter(code)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Article list */}
        <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
          {filteredArticles.map((art) => {
            const isActive = art.id === activeArticle.id;
            return (
              <div
                key={art.id}
                className={`group relative rounded-xl border p-3 transition ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--bg-translation)]'
                    : 'bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectArticle(art.id);
                    setSelectedWord(null);
                    setSelectionHint(null);
                  }}
                  className="w-full text-left"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--accent-text)]">
                      {formatShortPair(art.sourceLang, art.targetLang)}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {art.paragraphs.length} ¶
                    </span>
                  </div>
                  <div className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--text-primary)]">
                    {art.title}
                  </div>
                  {art.subtitle && (
                    <div className="mt-1 line-clamp-1 text-[11px] text-[var(--text-muted)]">
                      {art.subtitle}
                    </div>
                  )}
                </button>
                {!art.isSeeded && (
                  <button
                    type="button"
                    onClick={() => onDeleteArticle(art.id)}
                    aria-label={`Delete ${art.title}`}
                    className="absolute right-2 top-2 rounded p-1 text-[var(--text-muted)] opacity-0 transition hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          {filteredArticles.length === 0 && (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              No matching articles. Import a custom Markdown or text passage to start reading.
            </p>
          )}
        </div>
      </aside>

      {/* Main Bilingual Reader Canvas */}
      <section className="flex min-w-0 flex-col gap-4">
        {/* Reader Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--bg-surface)] px-4 py-3 shadow-xs">
          {/* Bilingual Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="inline-flex rounded-xl bg-[var(--bg-elevated)] p-1"
              role="group"
              aria-label="Bilingual reading mode"
            >
              <button
                type="button"
                data-testid="readfrog-mode-inline"
                aria-pressed={preferences.bilingualMode === 'inline'}
                onClick={() => setMode('inline')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  preferences.bilingualMode === 'inline'
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Rows3 className="h-3.5 w-3.5" />
                <span>Inline</span>
              </button>
              <button
                type="button"
                data-testid="readfrog-mode-split"
                aria-pressed={preferences.bilingualMode === 'split'}
                onClick={() => setMode('split')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  preferences.bilingualMode === 'split'
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Split</span>
              </button>
              <button
                type="button"
                data-testid="readfrog-mode-original"
                aria-pressed={preferences.bilingualMode === 'original'}
                onClick={() => setMode('original')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  preferences.bilingualMode === 'original'
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Original</span>
              </button>
            </div>

            {/* Hover-reveal toggle */}
            <button
              type="button"
              onClick={() => onUpdatePreferences({ hoverReveal: !preferences.hoverReveal })}
              aria-pressed={preferences.hoverReveal}
              title={
                preferences.bilingualMode === 'original'
                  ? 'Reveal translation on hover over a paragraph'
                  : 'Blur translations until hover to test comprehension'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                preferences.hoverReveal
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              {preferences.hoverReveal ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>
                {preferences.bilingualMode === 'original'
                  ? preferences.hoverReveal
                    ? 'Hover Peek: On'
                    : 'Hover Peek'
                  : preferences.hoverReveal
                    ? 'Blur Recall: On'
                    : 'Blur Recall'}
              </span>
            </button>
          </div>

          {/* Typography controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-canvas)] px-2 py-1">
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({ fontSize: Math.max(14, preferences.fontSize - 1) })
                }
                aria-label="Decrease font size"
                className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[2.6rem] text-center text-xs font-semibold text-[var(--text-primary)]">
                {preferences.fontSize}px
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({ fontSize: Math.min(24, preferences.fontSize + 1) })
                }
                aria-label="Increase font size"
                className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={cycleLineHeight}
              title="Cycle line height"
              className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
            >
              <span>Leading {preferences.lineHeight}×</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({
                  fontFamily: preferences.fontFamily === 'sans' ? 'serif' : 'sans',
                })
              }
              title="Toggle serif / sans reading font"
              className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
            >
              <Type className="h-3.5 w-3.5" />
              <span>{preferences.fontFamily === 'serif' ? 'Serif' : 'Sans'}</span>
            </button>
          </div>
        </div>

        {/* Active Article Sheet */}
        <article
          data-testid="readfrog-article-sheet"
          data-bilingual-mode={preferences.bilingualMode}
          className="rounded-2xl border bg-[var(--bg-surface)] px-6 py-7 shadow-xs sm:px-9"
        >
          {/* Article Header */}
          <header className="mb-6 border-b pb-5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                  <Languages className="h-3.5 w-3.5" />
                  <span>
                    {getLanguageMeta(activeArticle.sourceLang).nativeName} →{' '}
                    {getLanguageMeta(activeArticle.targetLang).nativeName}
                  </span>
                </span>
                <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                  {activeArticle.difficulty}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {translatedParagraphCount}/{activeArticle.paragraphs.length} paragraphs translated
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenAiTranslate(activeArticle)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent)] hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Translate &amp; Extract Vocab</span>
              </button>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[1.75rem]">
              {activeArticle.title}
            </h1>
            {activeArticle.subtitle && (
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                {activeArticle.subtitle}
              </p>
            )}
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              Tip: Click any word to inspect &amp; save it to your Personal Vocabulary Bank, or
              highlight a phrase. Saved words appear highlighted in warm amber.
            </p>
          </header>

          {/* Multi-word selection capture banner */}
          {selectionHint && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)] bg-[var(--bg-translation)] px-4 py-2.5 text-xs">
              <div className="text-[var(--text-primary)]">
                Selected phrase: <strong className="font-semibold">“{selectionHint.text}”</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const para = activeArticle.paragraphs.find(
                      (p) => p.id === selectionHint.paragraphId,
                    );
                    if (para) {
                      openInspectorForTerm(selectionHint.text, para, 0);
                    }
                  }}
                  className="rounded-lg bg-[var(--accent)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  Save Phrase
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const para = activeArticle.paragraphs.find(
                      (p) => p.id === selectionHint.paragraphId,
                    );
                    onOpenAiGrammar(
                      selectionHint.sentence,
                      para?.original ?? selectionHint.sentence,
                      activeArticle,
                    );
                    setSelectionHint(null);
                  }}
                  className="rounded-lg border bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Explain Grammar in AI
                </button>
                <button
                  type="button"
                  onClick={() => setSelectionHint(null)}
                  aria-label="Dismiss selection"
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Split-mode column header */}
          {preferences.bilingualMode === 'split' && (
            <div className="mb-3 hidden grid-cols-2 gap-6 border-b pb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] md:grid">
              <div>Original ({getLanguageMeta(activeArticle.sourceLang).nativeName})</div>
              <div>Translation ({getLanguageMeta(activeArticle.targetLang).nativeName})</div>
            </div>
          )}

          {/* Paragraphs */}
          <div className="space-y-6">
            {activeArticle.paragraphs.map((paragraph, index) => {
              const hasTranslation = paragraph.translation.trim().length > 0;
              const isInspectorHere = selectedWord?.paragraphId === paragraph.id;

              return (
                <div
                  key={paragraph.id}
                  data-testid={`readfrog-paragraph-${index}`}
                  className="rf-paragraph-card group rounded-xl border border-transparent p-3 -mx-3 transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-canvas)]/50"
                >
                  {/* Inline Mode */}
                  {preferences.bilingualMode === 'inline' && (
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">{renderClickableParagraph(paragraph)}</div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAiGrammar(
                              extractSentenceAtOffset(paragraph.original, 0),
                              paragraph.original,
                              activeArticle,
                            )
                          }
                          title="Deep-dive grammar & nuance in AI"
                          className="shrink-0 rounded-lg border bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] opacity-0 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)] group-hover:opacity-100 focus:opacity-100"
                        >
                          Grammar AI
                        </button>
                      </div>

                      {hasTranslation ? (
                        <div
                          lang={getLanguageMeta(activeArticle.targetLang).bcp47}
                          className={`rounded-r-xl border-l-[3px] border-[var(--bg-translation-border)] bg-[var(--bg-translation)] px-4 py-2.5 text-[var(--text-translation)] ${
                            preferences.hoverReveal ? 'rf-hover-blur' : ''
                          }`}
                          style={{
                            fontSize: `${Math.max(14, preferences.fontSize - 1)}px`,
                            lineHeight: preferences.lineHeight,
                          }}
                        >
                          {paragraph.translation}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between rounded-xl border border-dashed bg-[var(--bg-elevated)]/60 px-3.5 py-2 text-xs text-[var(--text-muted)]">
                          <span>No translation yet for paragraph {index + 1}.</span>
                          <button
                            type="button"
                            onClick={() => onOpenAiTranslate(activeArticle)}
                            className="font-semibold text-[var(--accent-text)] hover:underline"
                          >
                            Translate with AI →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Side-by-Side Split Mode */}
                  {preferences.bilingualMode === 'split' && (
                    <div
                      data-testid={`readfrog-split-row-${index}`}
                      className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6"
                    >
                      <div className="min-w-0">{renderClickableParagraph(paragraph)}</div>
                      <div className="flex flex-col justify-between gap-2 rounded-xl border-l-[3px] border-[var(--bg-translation-border)] bg-[var(--bg-translation)] px-4 py-3">
                        {hasTranslation ? (
                          <p
                            lang={getLanguageMeta(activeArticle.targetLang).bcp47}
                            className={`text-[var(--text-translation)] ${
                              preferences.hoverReveal ? 'rf-hover-blur' : ''
                            }`}
                            style={{
                              fontSize: `${Math.max(14, preferences.fontSize - 1)}px`,
                              lineHeight: preferences.lineHeight,
                            }}
                          >
                            {paragraph.translation}
                          </p>
                        ) : (
                          <p className="text-xs italic text-[var(--text-muted)]">
                            Untranslated — open AI Translator to fill paired translation.
                          </p>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAiGrammar(
                                extractSentenceAtOffset(paragraph.original, 0),
                                paragraph.original,
                                activeArticle,
                              )
                            }
                            className="text-[11px] font-medium text-[var(--accent-text)] opacity-75 hover:opacity-100 hover:underline"
                          >
                            Explain grammar →
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Original Only Mode (+ Hover-Reveal Translation) */}
                  {preferences.bilingualMode === 'original' && (
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">{renderClickableParagraph(paragraph)}</div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {hasTranslation && (
                            <button
                              type="button"
                              onClick={() =>
                                setPinnedRevealId((prev) =>
                                  prev === paragraph.id ? null : paragraph.id,
                                )
                              }
                              className="rounded-lg border bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                            >
                              {pinnedRevealId === paragraph.id ? 'Hide' : 'Peek'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAiGrammar(
                                extractSentenceAtOffset(paragraph.original, 0),
                                paragraph.original,
                                activeArticle,
                              )
                            }
                            className="rounded-lg border bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] opacity-0 transition hover:border-[var(--accent)] hover:text-[var(--accent-text)] group-hover:opacity-100 focus:opacity-100"
                          >
                            Grammar AI
                          </button>
                        </div>
                      </div>

                      {hasTranslation && (preferences.hoverReveal || pinnedRevealId === paragraph.id) && (
                        <div
                          data-pinned={pinnedRevealId === paragraph.id ? 'true' : 'false'}
                          lang={getLanguageMeta(activeArticle.targetLang).bcp47}
                          className="rf-original-reveal rounded-r-xl border-l-[3px] border-[var(--bg-translation-border)] bg-[var(--bg-translation)] px-4 py-2 text-[var(--text-translation)]"
                          style={{
                            fontSize: `${Math.max(14, preferences.fontSize - 1)}px`,
                            lineHeight: preferences.lineHeight,
                          }}
                        >
                          {paragraph.translation}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Inline Word & Sentence Inspector Card */}
                  {isInspectorHere && selectedWord && (
                    <div
                      data-testid="readfrog-word-inspector"
                      className="mt-4 rounded-2xl border border-[var(--accent)]/50 bg-[var(--bg-elevated)] p-4 shadow-sm"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <BookmarkCheck className="h-4 w-4 text-[var(--accent)]" />
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {selectedWord.existingId ? 'Edit Saved Term' : 'Save to Vocabulary Bank'}
                          </span>
                          <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                            {getLanguageMeta(activeArticle.sourceLang).nativeName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedWord(null)}
                          aria-label="Close word inspector"
                          className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-[var(--text-secondary)]">
                            Word / Phrase
                          </span>
                          <input
                            type="text"
                            value={selectedWord.word}
                            onChange={(e) =>
                              setSelectedWord({ ...selectedWord, word: e.target.value })
                            }
                            className="w-full rounded-lg border bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-[var(--text-secondary)]">
                            Translation / Meaning
                          </span>
                          <input
                            type="text"
                            data-testid="readfrog-word-translation-input"
                            value={selectedWord.translation}
                            onChange={(e) =>
                              setSelectedWord({ ...selectedWord, translation: e.target.value })
                            }
                            placeholder={`Meaning in ${getLanguageMeta(activeArticle.targetLang).name}…`}
                            className="w-full rounded-lg border bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-[var(--text-secondary)]">
                            Reading / Phonetic (optional)
                          </span>
                          <input
                            type="text"
                            value={selectedWord.reading}
                            onChange={(e) =>
                              setSelectedWord({ ...selectedWord, reading: e.target.value })
                            }
                            placeholder="IPA, kana, or pinyin"
                            className="w-full rounded-lg border bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                          />
                        </label>

                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-1 text-xs">
                            <span className="font-medium text-[var(--text-secondary)]">
                              Part of Speech
                            </span>
                            <select
                              value={selectedWord.partOfSpeech}
                              onChange={(e) =>
                                setSelectedWord({
                                  ...selectedWord,
                                  partOfSpeech: e.target.value as PartOfSpeech,
                                })
                              }
                              className="w-full rounded-lg border bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                            >
                              {PARTS_OF_SPEECH.map((pos) => (
                                <option key={pos} value={pos}>
                                  {pos}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="space-y-1 text-xs">
                            <span className="font-medium text-[var(--text-secondary)]">
                              Mastery
                            </span>
                            <select
                              value={selectedWord.mastery}
                              onChange={(e) =>
                                setSelectedWord({
                                  ...selectedWord,
                                  mastery: e.target.value as MasteryStatus,
                                })
                              }
                              className="w-full rounded-lg border bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                            >
                              {(['new', 'learning', 'mastered'] as const).map((status) => (
                                <option key={status} value={status}>
                                  {MASTERY_LABELS[status]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>

                      <div className="mt-3 rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-muted)]">Context: </span>
                        {selectedWord.contextSentence}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid="readfrog-save-word-btn"
                            onClick={handleSaveSelectedWord}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
                          >
                            <BookmarkCheck className="h-3.5 w-3.5" />
                            <span>
                              {selectedWord.existingId ? 'Update Vocabulary' : 'Save to Vocab Bank'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onOpenAiGrammar(
                                selectedWord.contextSentence,
                                paragraph.original,
                                activeArticle,
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                            <span>Grammar Deep-Dive</span>
                          </button>
                        </div>

                        {selectedWord.existingId && (
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedWord.existingId) {
                                onDeleteVocab(selectedWord.existingId);
                              }
                              setSelectedWord(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Import Custom Article / Markdown Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Import custom article or Markdown"
        >
          <div className="w-full max-w-xl rounded-2xl border bg-[var(--bg-surface)] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Import Article or Markdown
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Paste plain text, Markdown, or bilingual pairs separated by <code>||</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Close import dialog"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--text-secondary)]">Title (optional)</span>
                <input
                  type="text"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                  placeholder="Auto-detected from # Heading or first line"
                  className="w-full rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Source Language</span>
                  <select
                    value={importSourceLang}
                    onChange={(e) => setImportSourceLang(e.target.value as LanguageCode)}
                    className="w-full rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name} ({lang.nativeName})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">Target Language</span>
                  <select
                    value={importTargetLang}
                    onChange={(e) => setImportTargetLang(e.target.value as LanguageCode)}
                    className="w-full rounded-xl border bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name} ({lang.nativeName})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Article Text or Markdown
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    <FileUp className="h-3.5 w-3.5" />
                    <span>Upload .md / .txt</span>
                    <input
                      type="file"
                      accept=".md,.markdown,.txt,text/plain,text/markdown"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={7}
                  value={importBody}
                  onChange={(e) => {
                    setImportBody(e.target.value);
                    setImportError(null);
                  }}
                  placeholder={
                    '# Sample Article\n\nPaste foreign paragraphs separated by blank lines.\n\nOptional bilingual line: Bonjour le monde. || Hello world.'
                  }
                  className="w-full rounded-xl border bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              {importError && (
                <div className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                  {importError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateArticle}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                >
                  Add to Reader
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
