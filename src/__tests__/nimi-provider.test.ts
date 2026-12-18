import { describe, expect, it, vi } from 'vitest';
import {
  dispatchVocabularyIntegrationOperation,
  READ_FROG_VOCAB_INTEGRATION_ID,
  READ_FROG_VOCAB_OPERATIONS,
  requestVocabularyIntegrationScope,
  selectVocabStatsSnapshot,
  selectVocabTermsSnapshot,
  serveVocabularyIntegrationScope,
  VOCAB_GET_STATS_OP,
  VOCAB_LIST_TERMS_OP,
} from '../nimi/vocabulary-provider';
import { createInitialWorkspace } from '../reader/starter-content';

describe('Read Frog Cross-App Vocabulary Integration Provider', () => {
  const fixedNow = new Date('2026-04-10T12:00:00.000Z');
  const workspace = createInitialWorkspace(fixedNow);

  it('declares strict NimiIntegrationProviderOperation descriptors with retryPolicy none and supportsCancel false', () => {
    expect(READ_FROG_VOCAB_INTEGRATION_ID).toBe('io.github.nimiplatform.read-frog.vocabulary.v1');
    expect(READ_FROG_VOCAB_OPERATIONS).toHaveLength(2);
    expect(READ_FROG_VOCAB_OPERATIONS.map((op) => op.name)).toEqual([
      VOCAB_LIST_TERMS_OP,
      VOCAB_GET_STATS_OP,
    ]);
    for (const op of READ_FROG_VOCAB_OPERATIONS) {
      expect(op.effect).toBe('read');
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
      expect(() => JSON.parse(op.inputSchemaJson)).not.toThrow();
      expect(() => JSON.parse(op.outputSchemaJson)).not.toThrow();
    }
  });

  it('filters vocabulary terms by language, mastery, dueOnly, query, and limit', () => {
    const jpTerms = selectVocabTermsSnapshot(workspace, { language: 'ja' }, fixedNow);
    expect(jpTerms.totalMatching).toBe(2);
    expect(jpTerms.terms.every((t) => t.language === 'ja')).toBe(true);

    const masteredOnly = selectVocabTermsSnapshot(workspace, { mastery: 'mastered' }, fixedNow);
    expect(masteredOnly.totalMatching).toBe(2);
    expect(masteredOnly.terms.every((t) => t.mastery === 'mastered')).toBe(true);

    const dueOnly = selectVocabTermsSnapshot(workspace, { dueOnly: true }, fixedNow);
    expect(dueOnly.terms.every((t) => t.isDue)).toBe(true);
    expect(dueOnly.totalMatching).toBeGreaterThan(0);

    const searchRes = selectVocabTermsSnapshot(
      workspace,
      { query: 'sobremesa', limit: 1 },
      fixedNow,
    );
    expect(searchRes.totalMatching).toBe(1);
    expect(searchRes.terms[0].word).toBe('sobremesa');
  });

  it('returns accurate vocabulary and study statistics', () => {
    const stats = selectVocabStatsSnapshot(workspace, fixedNow);
    expect(stats.totalTerms).toBe(8);
    expect(stats.newCount + stats.learningCount + stats.masteredCount).toBe(8);
    expect(stats.articleCount).toBe(4);
    expect(stats.languages).toEqual({ en: 2, ja: 2, es: 2, zh: 2 });
  });

  it('serves provider registration, polling, call completion, error handling, and unregistration', async () => {
    const controller = new AbortController();
    const completed: { callId: string; resultJson: string; errorCode: string }[] = [];
    let pollCount = 0;

    const registerProvider = vi.fn(async () => ({ targetRef: 'rf-target-1' }));
    const unregisterProvider = vi.fn(async () => undefined);
    const pollProvider = vi.fn(async () => {
      pollCount += 1;
      if (pollCount === 1) {
        return {
          calls: [
            {
              callId: 'call-1',
              targetRef: 'rf-target-1',
              operation: VOCAB_GET_STATS_OP,
              inputJson: '{}',
            },
            {
              callId: 'call-2',
              targetRef: 'rf-target-1',
              operation: 'vocabulary.unknown_op',
              inputJson: '{}',
            },
          ],
        };
      }
      controller.abort();
      return { calls: [] };
    });
    const completeProvider = vi.fn(async (payload) => {
      completed.push(payload);
    });

    await serveVocabularyIntegrationScope(
      {
        registerProvider,
        unregisterProvider,
        pollProvider,
        completeProvider,
      } as never,
      () => workspace,
      controller.signal,
      { now: () => fixedNow },
    );

    expect(registerProvider).toHaveBeenCalledTimes(1);
    expect(unregisterProvider).toHaveBeenCalledWith({ targetRef: 'rf-target-1' });
    expect(completed).toHaveLength(2);
    expect(completed[0].errorCode).toBe('');
    expect(JSON.parse(completed[0].resultJson).totalTerms).toBe(8);
    expect(completed[1].errorCode).toBe('READFROG_UNSUPPORTED_OPERATION');
  });

  it('rejects malformed JSON inputs and omits `action` in requestVocabularyIntegrationScope', async () => {
    expect(() =>
      dispatchVocabularyIntegrationOperation(() => workspace, VOCAB_LIST_TERMS_OP, '{bad'),
    ).toThrow('READFROG_INVALID_INPUT');

    const requireSpy = vi.fn(async () => ({
      ok: true as const,
      scope: { signal: new AbortController().signal, client: {} } as never,
    }));

    const scope = await requestVocabularyIntegrationScope(requireSpy as never);
    expect(scope).not.toBeNull();
    const calledArg = (requireSpy.mock.calls as unknown as [Record<string, unknown>][])[0]?.[0];
    expect(calledArg).toEqual({ feature: 'Read Frog Vocabulary Integration' });
    expect('action' in calledArg).toBe(false);
  });
});
