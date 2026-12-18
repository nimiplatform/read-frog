import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BookmarkCheck,
  Layers,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AiTranslatorDrawer, type AiDrawerMode } from './components/AiTranslatorDrawer';
import { FlashcardsView } from './components/FlashcardsView';
import { ReaderView } from './components/ReaderView';
import { VocabularyView } from './components/VocabularyView';
import { startPassiveNimiLifecycleObserver } from './nimi/runtime';
import type { BilingualTranslationResult, ExtractedVocabItem } from './nimi/translator';
import { attachVocabularyIntegrationProvider } from './nimi/vocabulary-provider';
import { isCardDue, recordReviewInStats, scheduleVocabReview } from './reader/srs';
import { STARTER_ARTICLES } from './reader/starter-content';
import { loadWorkspace, saveWorkspace } from './reader/storage';
import { normalizeTermKey } from './reader/tokenizer';
import type {
  Article,
  LanguageCode,
  MasteryStatus,
  PartOfSpeech,
  ReaderPreferences,
  ReadFrogWorkspace,
  ReviewRating,
  VocabEntry,
} from './reader/types';

type ActiveNav = 'reader' | 'vocab' | 'review';

export default function App() {
  const [workspace, setWorkspace] = useState<ReadFrogWorkspace>(() => loadWorkspace());
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;

  const [activeNav, setActiveNav] = useState<ActiveNav>('reader');

  // On-demand AI Bilingual Translator & Deep Explainer drawer state
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiDrawerMode, setAiDrawerMode] = useState<AiDrawerMode>('translate');
  const [aiSentence, setAiSentence] = useState<string | undefined>(undefined);
  const [aiContextParagraph, setAiContextParagraph] = useState<string | undefined>(undefined);
  const [aiSourceLang, setAiSourceLang] = useState<LanguageCode | undefined>(undefined);
  const [aiTargetLang, setAiTargetLang] = useState<LanguageCode | undefined>(undefined);

  // Persist workspace locally on every update.
  useEffect(() => {
    saveWorkspace(workspace);
  }, [workspace]);

  // Apply light/dark surface tone cleanly to documentElement.
  useEffect(() => {
    document.documentElement.dataset.theme = workspace.preferences.colorScheme;
  }, [workspace.preferences.colorScheme]);

  // Passive Nimi lifecycle observer + cross-app vocabulary integration provider.
  // NEVER clears local articles or personal vocabulary on transient disconnects!
  useEffect(() => {
    const detachLifecycle = startPassiveNimiLifecycleObserver({
      onTransientDisconnect: () => {
        // Local articles, bilingual reading position, and vocabulary stay completely intact.
      },
    });
    const detachIntegration = attachVocabularyIntegrationProvider({
      readWorkspace: () => workspaceRef.current,
    });
    return () => {
      detachLifecycle();
      detachIntegration();
    };
  }, []);

  const activeArticle = useMemo<Article>(
    () =>
      workspace.articles.find((a) => a.id === workspace.activeArticleId) ??
      workspace.articles[0] ??
      STARTER_ARTICLES[0],
    [workspace.articles, workspace.activeArticleId],
  );

  const dueCount = useMemo(() => {
    const now = new Date();
    return workspace.vocabulary.filter((v) => isCardDue(v, now)).length;
  }, [workspace.vocabulary]);

  const handleSelectArticle = useCallback((articleId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      activeArticleId: articleId,
    }));
  }, []);

  const handleImportArticle = useCallback((article: Article) => {
    setWorkspace((prev) => ({
      ...prev,
      articles: [article, ...prev.articles],
      activeArticleId: article.id,
    }));
  }, []);

  const handleDeleteArticle = useCallback((articleId: string) => {
    setWorkspace((prev) => {
      const remaining = prev.articles.filter((a) => a.id !== articleId);
      const safeArticles = remaining.length > 0 ? remaining : [...STARTER_ARTICLES];
      const nextActiveId =
        prev.activeArticleId === articleId ? safeArticles[0].id : prev.activeArticleId;
      return {
        ...prev,
        articles: safeArticles,
        activeArticleId: nextActiveId,
      };
    });
  }, []);

  const handleUpdatePreferences = useCallback((patch: Partial<ReaderPreferences>) => {
    setWorkspace((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const handleUpsertVocab = useCallback(
    (input: {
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
    }) => {
      const nowIso = new Date().toISOString();
      const normKey = normalizeTermKey(input.word, input.language);

      setWorkspace((prev) => {
        const existingIndex = prev.vocabulary.findIndex(
          (v) =>
            (input.existingId && v.id === input.existingId) ||
            (v.language === input.language &&
              normalizeTermKey(v.word, v.language) === normKey),
        );

        if (existingIndex >= 0) {
          const existing = prev.vocabulary[existingIndex];
          const updated: VocabEntry = {
            ...existing,
            word: input.word,
            reading: input.reading,
            translation: input.translation,
            contextSentence: input.contextSentence,
            partOfSpeech: input.partOfSpeech,
            mastery: input.mastery,
            updatedAt: nowIso,
          };
          const nextVocab = [...prev.vocabulary];
          nextVocab[existingIndex] = updated;
          return { ...prev, vocabulary: nextVocab };
        }

        const created: VocabEntry = {
          id: `vocab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          word: input.word,
          reading: input.reading,
          translation: input.translation,
          contextSentence: input.contextSentence,
          partOfSpeech: input.partOfSpeech,
          language: input.language,
          targetLanguage: input.targetLanguage,
          mastery: input.mastery,
          articleId: input.articleId,
          createdAt: nowIso,
          updatedAt: nowIso,
          intervalDays: 0,
          easeFactor: 2.5,
          repetitions: 0,
          lapses: 0,
          nextReviewAt: nowIso,
        };
        return {
          ...prev,
          vocabulary: [created, ...prev.vocabulary],
        };
      });
    },
    [],
  );

  const handleUpdateMastery = useCallback((vocabId: string, mastery: MasteryStatus) => {
    const nowIso = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      vocabulary: prev.vocabulary.map((v) =>
        v.id === vocabId ? { ...v, mastery, updatedAt: nowIso } : v,
      ),
    }));
  }, []);

  const handleDeleteVocab = useCallback((vocabId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      vocabulary: prev.vocabulary.filter((v) => v.id !== vocabId),
    }));
  }, []);

  const handleRateCard = useCallback((vocabId: string, rating: ReviewRating) => {
    const now = new Date();
    setWorkspace((prev) => ({
      ...prev,
      vocabulary: prev.vocabulary.map((v) =>
        v.id === vocabId ? scheduleVocabReview(v, rating, now) : v,
      ),
      reviewStats: recordReviewInStats(prev.reviewStats, now),
    }));
  }, []);

  const mergeExtractedVocab = useCallback(
    (
      prevVocab: readonly VocabEntry[],
      items: readonly ExtractedVocabItem[],
      sourceLang: LanguageCode,
      targetLang: LanguageCode,
      articleId?: string,
    ): { readonly nextVocab: readonly VocabEntry[]; readonly addedCount: number } => {
      const nowIso = new Date().toISOString();
      const existingKeys = new Set(
        prevVocab
          .filter((v) => v.language === sourceLang)
          .map((v) => normalizeTermKey(v.word, v.language)),
      );
      const additions: VocabEntry[] = [];

      for (const item of items) {
        const key = normalizeTermKey(item.word, sourceLang);
        if (!key || existingKeys.has(key)) continue;
        existingKeys.add(key);
        additions.push({
          id: `vocab-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          word: item.word,
          reading: item.reading,
          translation: item.translation,
          contextSentence: item.contextSentence,
          partOfSpeech: item.partOfSpeech,
          language: sourceLang,
          targetLanguage: targetLang,
          mastery: 'new',
          articleId,
          createdAt: nowIso,
          updatedAt: nowIso,
          intervalDays: 0,
          easeFactor: 2.5,
          repetitions: 0,
          lapses: 0,
          nextReviewAt: nowIso,
        });
      }

      return {
        nextVocab: [...additions, ...prevVocab],
        addedCount: additions.length,
      };
    },
    [],
  );

  const handleApplyTranslationAndVocab = useCallback(
    (payload: {
      readonly result: BilingualTranslationResult;
      readonly sourceText: string;
      readonly updateActiveArticle: boolean;
    }): { readonly vocabAddedCount: number; readonly articleTitle: string } => {
      const nowIso = new Date().toISOString();
      const { result, updateActiveArticle } = payload;

      const current = workspaceRef.current;
      const targetArticleId = updateActiveArticle
        ? activeArticle.id
        : `article-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const targetTitle = updateActiveArticle ? activeArticle.title : result.title;

      const { addedCount } = mergeExtractedVocab(
        current.vocabulary,
        result.vocabulary,
        result.sourceLang,
        result.targetLang,
        targetArticleId,
      );

      setWorkspace((prev) => {
        const merged = mergeExtractedVocab(
          prev.vocabulary,
          result.vocabulary,
          result.sourceLang,
          result.targetLang,
          targetArticleId,
        );

        if (updateActiveArticle) {
          const updatedArticles = prev.articles.map((art) => {
            if (art.id !== activeArticle.id) return art;
            const mergedParagraphs = art.paragraphs.map((p, idx) => ({
              ...p,
              translation: result.paragraphs[idx]?.translation || p.translation,
            }));
            return {
              ...art,
              targetLang: result.targetLang,
              paragraphs: mergedParagraphs,
              updatedAt: nowIso,
            };
          });
          return {
            ...prev,
            articles: updatedArticles,
            vocabulary: merged.nextVocab,
          };
        }

        const newArticle: Article = {
          id: targetArticleId,
          title: result.title,
          subtitle: result.culturalNote || 'Translated with Read Frog AI',
          author: 'AI Bilingual Translation',
          sourceLang: result.sourceLang,
          targetLang: result.targetLang,
          difficulty: 'Intermediate',
          tags: ['AI Translated'],
          paragraphs: result.paragraphs,
          isSeeded: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        return {
          ...prev,
          articles: [newArticle, ...prev.articles],
          activeArticleId: newArticle.id,
          vocabulary: merged.nextVocab,
        };
      });

      setActiveNav('reader');
      return { vocabAddedCount: addedCount, articleTitle: targetTitle };
    },
    [activeArticle.id, activeArticle.title, mergeExtractedVocab],
  );

  const handleSaveExtractedVocab = useCallback(
    (
      items: readonly ExtractedVocabItem[],
      sourceLang: LanguageCode,
      targetLang: LanguageCode,
    ): number => {
      const preview = mergeExtractedVocab(
        workspaceRef.current.vocabulary,
        items,
        sourceLang,
        targetLang,
        activeArticle.id,
      );
      setWorkspace((prev) => {
        const merged = mergeExtractedVocab(
          prev.vocabulary,
          items,
          sourceLang,
          targetLang,
          activeArticle.id,
        );
        return { ...prev, vocabulary: merged.nextVocab };
      });
      return preview.addedCount;
    },
    [activeArticle.id, mergeExtractedVocab],
  );

  const openAiDrawerForTranslate = useCallback((article?: Article) => {
    const target = article ?? activeArticle;
    setAiDrawerMode('translate');
    setAiSentence(undefined);
    setAiContextParagraph(undefined);
    setAiSourceLang(target.sourceLang);
    setAiTargetLang(target.targetLang);
    setAiDrawerOpen(true);
  }, [activeArticle]);

  const openAiDrawerForGrammar = useCallback(
    (
      sentence: string,
      contextParagraph: string,
      sourceLang: LanguageCode,
      targetLang: LanguageCode,
    ) => {
      setAiDrawerMode('grammar');
      setAiSentence(sentence);
      setAiContextParagraph(contextParagraph);
      setAiSourceLang(sourceLang);
      setAiTargetLang(targetLang);
      setAiDrawerOpen(true);
    },
    [],
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Clean, non-intrusive Read Frog Top Navigation (ZERO Nimi badges/status chrome) */}
      <header className="sticky top-0 z-30 border-b bg-[var(--bg-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <img
              src="./icon.png"
              alt="Read Frog"
              className="h-9 w-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-translation)] object-contain p-0.5"
            />
            <div>
              <div className="text-sm font-bold leading-tight tracking-tight text-[var(--text-primary)]">
                Read Frog
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Immersive Bilingual Reader
              </div>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="flex items-center gap-1 rounded-2xl bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              data-testid="readfrog-nav-reader"
              aria-current={activeNav === 'reader' ? 'page' : undefined}
              onClick={() => setActiveNav('reader')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeNav === 'reader'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Reader</span>
            </button>

            <button
              type="button"
              data-testid="readfrog-nav-vocab"
              aria-current={activeNav === 'vocab' ? 'page' : undefined}
              onClick={() => setActiveNav('vocab')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeNav === 'vocab'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Vocabulary</span>
              <span
                data-testid="readfrog-vocab-count"
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  activeNav === 'vocab'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                }`}
              >
                {workspace.vocabulary.length}
              </span>
            </button>

            <button
              type="button"
              data-testid="readfrog-nav-review"
              aria-current={activeNav === 'review' ? 'page' : undefined}
              onClick={() => setActiveNav('review')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeNav === 'review'
                  ? 'bg-[var(--accent)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Review</span>
              {dueCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    activeNav === 'review'
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--warm-gold-soft)] text-[var(--warm-gold-text)]'
                  }`}
                >
                  {dueCount}
                </span>
              )}
            </button>
          </nav>

          {/* Right Controls: On-demand AI Translator + Theme Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="readfrog-open-ai-btn"
              onClick={() => openAiDrawerForTranslate(activeArticle)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hover)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Translator</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleUpdatePreferences({
                  colorScheme: workspace.preferences.colorScheme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label={
                workspace.preferences.colorScheme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="rounded-xl border bg-[var(--bg-canvas)] p-2 text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {workspace.preferences.colorScheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeNav === 'reader' && (
          <ReaderView
            articles={workspace.articles}
            activeArticle={activeArticle}
            vocabulary={workspace.vocabulary}
            preferences={workspace.preferences}
            onSelectArticle={handleSelectArticle}
            onImportArticle={handleImportArticle}
            onDeleteArticle={handleDeleteArticle}
            onUpdatePreferences={handleUpdatePreferences}
            onUpsertVocab={handleUpsertVocab}
            onDeleteVocab={handleDeleteVocab}
            onOpenAiTranslate={openAiDrawerForTranslate}
            onOpenAiGrammar={(sentence, para, art) =>
              openAiDrawerForGrammar(sentence, para, art.sourceLang, art.targetLang)
            }
          />
        )}

        {activeNav === 'vocab' && (
          <VocabularyView
            vocabulary={workspace.vocabulary}
            onUpsertVocab={handleUpsertVocab}
            onUpdateMastery={handleUpdateMastery}
            onDeleteVocab={handleDeleteVocab}
            onExplainSentence={(sentence, src, tgt) =>
              openAiDrawerForGrammar(sentence, sentence, src, tgt)
            }
          />
        )}

        {activeNav === 'review' && (
          <FlashcardsView
            vocabulary={workspace.vocabulary}
            reviewStats={workspace.reviewStats}
            onRateCard={handleRateCard}
            onGoToReader={() => setActiveNav('reader')}
          />
        )}
      </main>

      {/* On-demand AI Bilingual Translator & Deep Explainer Drawer */}
      <AiTranslatorDrawer
        open={aiDrawerOpen}
        initialMode={aiDrawerMode}
        activeArticle={activeArticle}
        initialSentence={aiSentence}
        initialContextParagraph={aiContextParagraph}
        initialSourceLang={aiSourceLang}
        initialTargetLang={aiTargetLang}
        onApplyTranslationAndVocab={handleApplyTranslationAndVocab}
        onSaveExtractedVocab={handleSaveExtractedVocab}
        onClose={() => setAiDrawerOpen(false)}
      />
    </div>
  );
}
