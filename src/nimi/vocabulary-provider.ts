import {
  getNimiShell,
  isNimiConnectionRequiredResult,
  waitForNimiShell,
  type NimiAppScope,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import { isLanguageCode } from '../reader/languages';
import { isCardDue } from '../reader/srs';
import { loadWorkspace } from '../reader/storage';
import type { LanguageCode, MasteryStatus, ReadFrogWorkspace } from '../reader/types';
import { guardNimiRuntime, type RequireRuntimeFn } from './runtime';

export const READ_FROG_VOCAB_INTEGRATION_ID =
  'io.github.nimiplatform.read-frog.vocabulary.v1';
export const READ_FROG_VOCAB_DISPLAY_NAME = 'Read Frog · Vocabulary Bank';
export const VOCAB_LIST_TERMS_OP = 'vocabulary.list_terms';
export const VOCAB_GET_STATS_OP = 'vocabulary.get_stats';

export interface VocabListTermsInput {
  readonly query?: string;
  readonly language?: LanguageCode | 'all';
  readonly mastery?: MasteryStatus | 'all';
  readonly dueOnly?: boolean;
  readonly limit?: number;
}

export interface ExportedVocabTerm {
  readonly id: string;
  readonly word: string;
  readonly reading: string;
  readonly translation: string;
  readonly contextSentence: string;
  readonly partOfSpeech: string;
  readonly language: LanguageCode;
  readonly targetLanguage: LanguageCode;
  readonly mastery: MasteryStatus;
  readonly intervalDays: number;
  readonly nextReviewAt: string;
  readonly isDue: boolean;
}

export interface VocabListTermsOutput {
  readonly generatedAt: string;
  readonly totalMatching: number;
  readonly terms: readonly ExportedVocabTerm[];
}

export interface VocabGetStatsOutput {
  readonly generatedAt: string;
  readonly totalTerms: number;
  readonly newCount: number;
  readonly learningCount: number;
  readonly masteredCount: number;
  readonly dueCount: number;
  readonly streakDays: number;
  readonly bestStreakDays: number;
  readonly reviewedToday: number;
  readonly totalReviews: number;
  readonly articleCount: number;
  readonly languages: Record<string, number>;
}

const LIST_TERMS_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    query: { type: 'string', maxLength: 120 },
    language: { type: 'string', enum: ['en', 'zh', 'ja', 'es', 'fr', 'de', 'ko', 'all'] },
    mastery: { type: 'string', enum: ['new', 'learning', 'mastered', 'all'] },
    dueOnly: { type: 'boolean' },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const LIST_TERMS_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    generatedAt: { type: 'string' },
    totalMatching: { type: 'integer' },
    terms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          word: { type: 'string' },
          reading: { type: 'string' },
          translation: { type: 'string' },
          contextSentence: { type: 'string' },
          partOfSpeech: { type: 'string' },
          language: { type: 'string' },
          targetLanguage: { type: 'string' },
          mastery: { type: 'string' },
          intervalDays: { type: 'integer' },
          nextReviewAt: { type: 'string' },
          isDue: { type: 'boolean' },
        },
        required: [
          'id',
          'word',
          'reading',
          'translation',
          'contextSentence',
          'partOfSpeech',
          'language',
          'targetLanguage',
          'mastery',
          'intervalDays',
          'nextReviewAt',
          'isDue',
        ],
      },
    },
  },
  required: ['generatedAt', 'totalMatching', 'terms'],
});

const GET_STATS_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {},
});

const GET_STATS_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    generatedAt: { type: 'string' },
    totalTerms: { type: 'integer' },
    newCount: { type: 'integer' },
    learningCount: { type: 'integer' },
    masteredCount: { type: 'integer' },
    dueCount: { type: 'integer' },
    streakDays: { type: 'integer' },
    bestStreakDays: { type: 'integer' },
    reviewedToday: { type: 'integer' },
    totalReviews: { type: 'integer' },
    articleCount: { type: 'integer' },
    languages: {
      type: 'object',
      additionalProperties: { type: 'integer' },
    },
  },
  required: [
    'generatedAt',
    'totalTerms',
    'newCount',
    'learningCount',
    'masteredCount',
    'dueCount',
    'streakDays',
    'bestStreakDays',
    'reviewedToday',
    'totalReviews',
    'articleCount',
    'languages',
  ],
});

export const READ_FROG_VOCAB_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: VOCAB_LIST_TERMS_OP,
      displayName: 'List vocabulary terms',
      description:
        'List saved personal vocabulary terms from Read Frog with contextual sentences, translations, parts of speech, mastery status, and review schedules.',
      inputSchemaJson: LIST_TERMS_INPUT_SCHEMA,
      outputSchemaJson: LIST_TERMS_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: VOCAB_GET_STATS_OP,
      displayName: 'Get vocabulary & study statistics',
      description:
        'Return Read Frog vocabulary counts by mastery and language, due flashcard count, article count, and spaced-repetition streak statistics.',
      inputSchemaJson: GET_STATS_INPUT_SCHEMA,
      outputSchemaJson: GET_STATS_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

export function selectVocabTermsSnapshot(
  workspace: ReadFrogWorkspace,
  input: VocabListTermsInput = {},
  now: Date = new Date(),
): VocabListTermsOutput {
  const query = input.query?.trim().toLowerCase() ?? '';
  const langFilter =
    input.language && input.language !== 'all' && isLanguageCode(input.language)
      ? input.language
      : 'all';
  const masteryFilter =
    input.mastery === 'new' ||
    input.mastery === 'learning' ||
    input.mastery === 'mastered'
      ? input.mastery
      : 'all';
  const dueOnly = input.dueOnly === true;
  const rawLimit =
    typeof input.limit === 'number' && Number.isFinite(input.limit)
      ? Math.trunc(input.limit)
      : 30;
  const limit = Math.max(1, Math.min(100, rawLimit));

  const matched = workspace.vocabulary.filter((entry) => {
    if (langFilter !== 'all' && entry.language !== langFilter) return false;
    if (masteryFilter !== 'all' && entry.mastery !== masteryFilter) return false;
    if (dueOnly && !isCardDue(entry, now)) return false;
    if (query) {
      const hay = `${entry.word} ${entry.reading ?? ''} ${entry.translation} ${entry.contextSentence}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const terms: ExportedVocabTerm[] = matched.slice(0, limit).map((entry) => ({
    id: entry.id,
    word: entry.word,
    reading: entry.reading ?? '',
    translation: entry.translation,
    contextSentence: entry.contextSentence,
    partOfSpeech: entry.partOfSpeech,
    language: entry.language,
    targetLanguage: entry.targetLanguage,
    mastery: entry.mastery,
    intervalDays: entry.intervalDays,
    nextReviewAt: entry.nextReviewAt,
    isDue: isCardDue(entry, now),
  }));

  return {
    generatedAt: now.toISOString(),
    totalMatching: matched.length,
    terms,
  };
}

export function selectVocabStatsSnapshot(
  workspace: ReadFrogWorkspace,
  now: Date = new Date(),
): VocabGetStatsOutput {
  let newCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  let dueCount = 0;
  const languages: Record<string, number> = {};

  for (const entry of workspace.vocabulary) {
    if (entry.mastery === 'new') newCount += 1;
    else if (entry.mastery === 'learning') learningCount += 1;
    else masteredCount += 1;

    if (isCardDue(entry, now)) dueCount += 1;
    languages[entry.language] = (languages[entry.language] ?? 0) + 1;
  }

  return {
    generatedAt: now.toISOString(),
    totalTerms: workspace.vocabulary.length,
    newCount,
    learningCount,
    masteredCount,
    dueCount,
    streakDays: workspace.reviewStats.streakDays,
    bestStreakDays: workspace.reviewStats.bestStreakDays,
    reviewedToday: workspace.reviewStats.reviewedToday,
    totalReviews: workspace.reviewStats.totalReviews,
    articleCount: workspace.articles.length,
    languages,
  };
}

export function dispatchVocabularyIntegrationOperation(
  readWorkspace: () => ReadFrogWorkspace,
  operation: string,
  inputJson: string,
  now: Date = new Date(),
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim().length > 0) {
    try {
      parsed = JSON.parse(inputJson) as unknown;
    } catch {
      throw new Error('READFROG_INVALID_INPUT');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('READFROG_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  if (operation === VOCAB_LIST_TERMS_OP) {
    return selectVocabTermsSnapshot(
      readWorkspace(),
      {
        query: typeof obj.query === 'string' ? obj.query : undefined,
        language:
          obj.language === 'all' || isLanguageCode(obj.language)
            ? obj.language
            : undefined,
        mastery:
          obj.mastery === 'new' ||
          obj.mastery === 'learning' ||
          obj.mastery === 'mastered' ||
          obj.mastery === 'all'
            ? obj.mastery
            : undefined,
        dueOnly: typeof obj.dueOnly === 'boolean' ? obj.dueOnly : undefined,
        limit: typeof obj.limit === 'number' ? obj.limit : undefined,
      },
      now,
    );
  }

  if (operation === VOCAB_GET_STATS_OP) {
    return selectVocabStatsSnapshot(readWorkspace(), now);
  }

  throw new Error('READFROG_UNSUPPORTED_OPERATION');
}

export async function serveVocabularyIntegrationScope(
  provider: NimiAppIntegrationProvider,
  readWorkspace: () => ReadFrogWorkspace,
  signal: AbortSignal,
  options: { readonly now?: () => Date } = {},
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: READ_FROG_VOCAB_INTEGRATION_ID,
    displayName: READ_FROG_VOCAB_DISPLAY_NAME,
    skill:
      'Read saved bilingual vocabulary terms, contextual sentences, mastery levels, and spaced-repetition study progress from Read Frog.',
    operations: [...READ_FROG_VOCAB_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('READFROG_TARGET_MISMATCH');
          }
          const payload = dispatchVocabularyIntegrationOperation(
            readWorkspace,
            call.operation,
            call.inputJson,
            options.now?.() ?? new Date(),
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^READFROG_[A-Z_]+$/.test(cause.message)
              ? cause.message
              : 'READFROG_OPERATION_FAILED';
        }
        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Resolves `scope.client.integration` directly without importing runtime SDK code.
 */
export function resolveIntegrationProviderFromScope(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * On-demand helper for integration runtime requests (explicitly omits `action`).
 */
export async function requestVocabularyIntegrationScope(
  requireRuntimeFn: RequireRuntimeFn = guardNimiRuntime,
): Promise<NimiAppScope | null> {
  const guard = await requireRuntimeFn({
    feature: 'Read Frog Vocabulary Integration',
  });
  if (isNimiConnectionRequiredResult(guard) || !guard.ok) {
    return null;
  }
  return guard.scope;
}

/**
 * Passively attaches to `<nimi-shell>` and registers `io.github.nimiplatform.read-frog.vocabulary.v1`
 * whenever a connected Runtime scope provides `scope.client.integration`.
 */
export function attachVocabularyIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly readWorkspace?: () => ReadFrogWorkspace;
  } = {},
): () => void {
  const readWorkspace = options.readWorkspace ?? loadWorkspace;
  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = () => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined) => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveIntegrationProviderFromScope(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveVocabularyIntegrationScope(provider, readWorkspace, controller.signal)
      .catch(() => undefined)
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event) => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = () => stopCurrent();
  const onRevoked = () => stopCurrent();

  const bind = (shell: NimiShellElement) => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
