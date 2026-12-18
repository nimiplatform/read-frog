import { describe, expect, it, vi } from 'vitest';
import {
  buildBilingualTranslationMessages,
  parseBilingualTranslationResponse,
  parseGrammarDeepDiveResponse,
  streamBilingualTranslation,
} from '../nimi/translator';
import { NIMI_CONNECTION_REQUIRED_REASON_CODE, SLOT_TRANSLATOR } from '../nimi/runtime';

describe('AI Bilingual Translator & Deep Explainer', () => {
  it('builds numbered bilingual translation prompt messages', () => {
    const messages = buildBilingualTranslationMessages({
      sourceText: 'First paragraph.\n\nSecond paragraph.',
      sourceLang: 'en',
      targetLang: 'zh',
      articleTitle: 'Test Essay',
    });

    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[0].text).toContain('4 to 6');
    expect(messages[1].text).toContain('[P1] First paragraph.');
    expect(messages[1].text).toContain('[P2] Second paragraph.');
  });

  it('parses fenced JSON bilingual translations with extracted vocabulary and deduplicates terms', () => {
    const raw = [
      'Here is your translation:',
      '```json',
      JSON.stringify({
        title: 'Stories and Fluency',
        sourceLang: 'en',
        targetLang: 'zh',
        paragraphs: [
          {
            original: 'Real stories keep curiosity alive.',
            translation: '真实的故事让好奇心保持鲜活。',
          },
          {
            original: 'Context deepens comprehension naturally.',
            translation: '语境让理解自然而然地加深。',
          },
        ],
        vocabulary: [
          {
            word: 'curiosity',
            reading: '/ˌkjʊr.iˈɑː.sə.ti/',
            translation: '好奇心',
            partOfSpeech: 'noun',
            contextSentence: 'Real stories keep curiosity alive.',
          },
          {
            word: 'curiosity',
            translation: 'duplicate entry ignored',
            partOfSpeech: 'noun',
          },
          {
            word: 'comprehension',
            translation: '理解力',
            partOfSpeech: 'noun',
            contextSentence: 'Context deepens comprehension naturally.',
          },
        ],
        culturalNote: 'Warm reflective prose suitable for intermediate learners.',
      }),
      '```',
    ].join('\n');

    const parsed = parseBilingualTranslationResponse(raw, {
      sourceText: 'Real stories keep curiosity alive.\n\nContext deepens comprehension naturally.',
      sourceLang: 'en',
      targetLang: 'zh',
    });

    expect(parsed.title).toBe('Stories and Fluency');
    expect(parsed.paragraphs).toHaveLength(2);
    expect(parsed.paragraphs[0].translation).toBe('真实的故事让好奇心保持鲜活。');
    expect(parsed.vocabulary).toHaveLength(2);
    expect(parsed.vocabulary[0].word).toBe('curiosity');
    expect(parsed.vocabulary[0].reading).toBe('/ˌkjʊr.iˈɑː.sə.ti/');
    expect(parsed.culturalNote).toContain('Warm reflective prose');
  });

  it('falls back cleanly to aligned prose paragraphs when AI output omits JSON', () => {
    const parsed = parseBilingualTranslationResponse(
      '[P1] 第一段译文。\n\n[P2] 第二段译文。',
      {
        sourceText: 'Original one.\n\nOriginal two.',
        sourceLang: 'en',
        targetLang: 'zh',
        articleTitle: 'Fallback Test',
      },
    );

    expect(parsed.title).toBe('Fallback Test');
    expect(parsed.paragraphs).toHaveLength(2);
    expect(parsed.paragraphs[0]).toMatchObject({
      original: 'Original one.',
      translation: '第一段译文。',
    });
    expect(parsed.paragraphs[1]).toMatchObject({
      original: 'Original two.',
      translation: '第二段译文。',
    });
  });

  it('parses grammar and nuance deep-dive JSON cleanly', () => {
    const raw = JSON.stringify({
      literalTranslation: 'Even the bitterness of coffee melts with the afterglow.',
      naturalTranslation: 'Even coffee’s bitterness blends with the lingering scenery.',
      toneAndRegister: 'Poetic literary essay tone (書き言葉).',
      grammarBreakdown: [
        {
          segment: 'さえも',
          role: 'emphatic particle',
          explanation: 'Emphasizes an extreme example ("even ...").',
        },
      ],
      culturalNuances: ['余韻 evokes aesthetic afterglow beyond literal sound.'],
      keyExpressions: [
        {
          word: '余韻',
          reading: 'よいん',
          translation: 'lingering resonance',
          partOfSpeech: 'noun',
          contextSentence: '珈琲の苦味さえも余韻と溶け合っている。',
        },
      ],
    });

    const parsed = parseGrammarDeepDiveResponse(raw, '珈琲の苦味さえも余韻と溶け合っている。');
    expect(parsed.naturalTranslation).toContain('lingering scenery');
    expect(parsed.grammarBreakdown).toHaveLength(1);
    expect(parsed.grammarBreakdown[0].segment).toBe('さえも');
    expect(parsed.keyExpressions).toHaveLength(1);
  });

  it('returns connection-required without throwing when Nimi runtime is disconnected', async () => {
    const requireSpy = vi.fn(async () => ({
      ok: false as const,
      reason: 'disconnected',
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    }));

    const outcome = await streamBilingualTranslation({
      request: { sourceText: 'Hello world.', sourceLang: 'en', targetLang: 'zh' },
      requireRuntimeFn: requireSpy as never,
    });

    expect(outcome).toEqual({ status: 'connection-required' });
    expect(requireSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ai',
        slotId: SLOT_TRANSLATOR,
      }),
    );
  });

  it('surfaces failed stream events cleanly', async () => {
    const outcome = await streamBilingualTranslation({
      request: { sourceText: 'Hello world.', sourceLang: 'en', targetLang: 'zh' },
      requireRuntimeFn: async () => ({
        ok: true,
        scope: {
          signal: new AbortController().signal,
          client: {
            ai: {
              text: {
                streamTurn: async () => ({
                  cancel: async () => undefined,
                  async *[Symbol.asyncIterator]() {
                    yield {
                      type: 'failed',
                      reasonCode: 'MODEL_UNAVAILABLE',
                      actionHint: 'Pick another model in Nimi Center',
                    };
                  },
                }),
              },
            },
          },
        } as never,
      }),
    });

    expect(outcome).toEqual({
      status: 'failed',
      message: 'MODEL_UNAVAILABLE (Pick another model in Nimi Center)',
    });
  });
});
