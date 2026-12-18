import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
} from '@nimiplatform/sdk/app';
import { getLanguageMeta, normalizeLanguageCode, PARTS_OF_SPEECH } from '../reader/languages';
import { alignParagraphTranslations, parseMarkdownOrTextToParagraphs } from '../reader/tokenizer';
import type { LanguageCode, ParagraphPair, PartOfSpeech } from '../reader/types';
import {
  guardNimiRuntime,
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  SLOT_TRANSLATOR,
  type RequireRuntimeFn,
} from './runtime';

export interface ExtractedVocabItem {
  readonly word: string;
  readonly reading?: string;
  readonly translation: string;
  readonly partOfSpeech: PartOfSpeech;
  readonly contextSentence: string;
}

export interface BilingualTranslationRequest {
  readonly sourceText: string;
  readonly sourceLang: LanguageCode;
  readonly targetLang: LanguageCode;
  readonly articleTitle?: string;
}

export interface BilingualTranslationResult {
  readonly title: string;
  readonly sourceLang: LanguageCode;
  readonly targetLang: LanguageCode;
  readonly paragraphs: readonly ParagraphPair[];
  readonly vocabulary: readonly ExtractedVocabItem[];
  readonly culturalNote: string;
  readonly rawText: string;
}

export interface GrammarDeepDiveRequest {
  readonly sentence: string;
  readonly sourceLang: LanguageCode;
  readonly targetLang: LanguageCode;
  readonly contextParagraph?: string;
}

export interface GrammarPoint {
  readonly segment: string;
  readonly role: string;
  readonly explanation: string;
}

export interface GrammarDeepDiveResult {
  readonly sentence: string;
  readonly literalTranslation: string;
  readonly naturalTranslation: string;
  readonly toneAndRegister: string;
  readonly grammarBreakdown: readonly GrammarPoint[];
  readonly culturalNuances: readonly string[];
  readonly keyExpressions: readonly ExtractedVocabItem[];
  readonly rawText: string;
}

export type TranslatorStreamOutcome<T> =
  | { readonly status: 'completed'; readonly data: T }
  | { readonly status: 'connection-required' }
  | { readonly status: 'canceled' }
  | { readonly status: 'failed'; readonly message: string };

function extractJsonBlock(rawText: string): string | null {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]?.trim()) {
    return fenced[1].trim();
  }
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  return rawText.slice(start, end + 1).trim();
}

function normalizePartOfSpeech(value: unknown): PartOfSpeech {
  if (typeof value !== 'string') return 'phrase';
  const lower = value.trim().toLowerCase();
  if ((PARTS_OF_SPEECH as readonly string[]).includes(lower)) {
    return lower as PartOfSpeech;
  }
  if (lower.startsWith('n')) return 'noun';
  if (lower.startsWith('v')) return 'verb';
  if (lower.startsWith('adj')) return 'adjective';
  if (lower.startsWith('adv')) return 'adverb';
  if (lower.includes('idiom')) return 'idiom';
  if (lower.includes('expr')) return 'expression';
  return 'phrase';
}

function parseExtractedVocabArray(
  rawList: unknown,
  fallbackSentence: string,
): ExtractedVocabItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: ExtractedVocabItem[] = [];
  const seen = new Set<string>();

  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const obj = raw as Record<string, unknown>;
    const word = typeof obj.word === 'string' ? obj.word.trim() : '';
    const translation =
      typeof obj.translation === 'string'
        ? obj.translation.trim()
        : typeof obj.meaning === 'string'
          ? obj.meaning.trim()
          : '';
    if (!word || !translation) continue;

    const dedupeKey = word.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const reading =
      typeof obj.reading === 'string' && obj.reading.trim()
        ? obj.reading.trim()
        : typeof obj.phonetic === 'string' && obj.phonetic.trim()
          ? obj.phonetic.trim()
          : undefined;
    const contextSentence =
      typeof obj.contextSentence === 'string' && obj.contextSentence.trim()
        ? obj.contextSentence.trim()
        : typeof obj.context === 'string' && obj.context.trim()
          ? obj.context.trim()
          : fallbackSentence;

    items.push({
      word,
      reading,
      translation,
      partOfSpeech: normalizePartOfSpeech(obj.partOfSpeech ?? obj.pos),
      contextSentence,
    });
    if (items.length >= 8) break;
  }

  return items;
}

function toStringArray(value: unknown, limit = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, limit);
}

export function buildBilingualTranslationMessages(
  req: BilingualTranslationRequest,
): readonly NimiLocalAppTextMessage[] {
  const srcMeta = getLanguageMeta(req.sourceLang);
  const tgtMeta = getLanguageMeta(req.targetLang);
  const parsedParagraphs = parseMarkdownOrTextToParagraphs(req.sourceText);
  const numberedSource = parsedParagraphs
    .map((p, i) => `[P${i + 1}] ${p.original}`)
    .join('\n\n');

  return [
    {
      role: 'system',
      text: [
        'You are Read Frog AI Bilingual Translator, an expert literary translator and language-acquisition coach.',
        `Translate every numbered paragraph faithfully from ${srcMeta.name} (${srcMeta.nativeName}) into natural, fluent ${tgtMeta.name} (${tgtMeta.nativeName}), preserving paragraph alignment 1-to-1.`,
        'Also extract 4 to 6 high-value idioms, expressions, or vocabulary words from the passage with contextual translations and short readings/phonetics when helpful.',
        'Respond strictly with a fenced ```json block matching this schema:',
        '{"title":"Short article title","sourceLang":"en","targetLang":"zh","paragraphs":[{"original":"...","translation":"..."}],"vocabulary":[{"word":"...","reading":"optional phonetic/kana/pinyin","translation":"contextual meaning","partOfSpeech":"noun|verb|adjective|adverb|idiom|phrase|expression","contextSentence":"exact sentence from passage"}],"culturalNote":"1-2 sentence tone/register note"}',
      ].join('\n'),
    },
    {
      role: 'user',
      text: [
        req.articleTitle ? `Article Title: ${req.articleTitle}` : '',
        `Source Language: ${srcMeta.name} (${req.sourceLang})`,
        `Target Language: ${tgtMeta.name} (${req.targetLang})`,
        `Paragraph Count: ${parsedParagraphs.length}`,
        '',
        numberedSource || req.sourceText.trim(),
      ]
        .filter((line, i, arr) => line !== '' || (i > 0 && arr[i - 1] !== ''))
        .join('\n'),
    },
  ];
}

export function parseBilingualTranslationResponse(
  rawText: string,
  req: Pick<BilingualTranslationRequest, 'sourceText' | 'sourceLang' | 'targetLang' | 'articleTitle'>,
): BilingualTranslationResult {
  const cleaned = rawText.trim();
  const sourcePairs = parseMarkdownOrTextToParagraphs(req.sourceText);
  const sourceOriginals = sourcePairs.map((p) => p.original);
  const fallbackSentence = sourceOriginals[0] ?? req.sourceText.trim();
  const fallbackTitle = req.articleTitle?.trim() || 'AI Translated Passage';

  const jsonText = extractJsonBlock(cleaned);
  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const title =
          typeof parsed.title === 'string' && parsed.title.trim()
            ? parsed.title.trim()
            : fallbackTitle;
        const sourceLang = normalizeLanguageCode(parsed.sourceLang, req.sourceLang);
        const targetLang = normalizeLanguageCode(parsed.targetLang, req.targetLang);

        const paragraphs: ParagraphPair[] = [];
        if (Array.isArray(parsed.paragraphs)) {
          parsed.paragraphs.forEach((item, index) => {
            if (typeof item === 'string' && item.trim()) {
              paragraphs.push({
                id: `ai-p-${index + 1}`,
                original: sourceOriginals[index] ?? item.trim(),
                translation: item.trim(),
              });
            } else if (item && typeof item === 'object' && !Array.isArray(item)) {
              const obj = item as Record<string, unknown>;
              const orig =
                typeof obj.original === 'string' && obj.original.trim()
                  ? obj.original.trim()
                  : sourceOriginals[index] ?? '';
              const trans =
                typeof obj.translation === 'string'
                  ? obj.translation.trim()
                  : typeof obj.translated === 'string'
                    ? obj.translated.trim()
                    : '';
              if (orig || trans) {
                paragraphs.push({
                  id: `ai-p-${index + 1}`,
                  original: orig || trans,
                  translation: trans,
                });
              }
            }
          });
        }

        const finalParagraphs =
          paragraphs.length > 0
            ? paragraphs
            : alignParagraphTranslations(sourceOriginals, [], 'ai-p');

        const vocabulary = parseExtractedVocabArray(
          parsed.vocabulary ?? parsed.keyVocabulary ?? parsed.terms,
          fallbackSentence,
        );

        const culturalNote =
          typeof parsed.culturalNote === 'string' && parsed.culturalNote.trim()
            ? parsed.culturalNote.trim()
            : typeof parsed.notes === 'string' && parsed.notes.trim()
              ? parsed.notes.trim()
              : '';

        return {
          title,
          sourceLang,
          targetLang,
          paragraphs: finalParagraphs,
          vocabulary,
          culturalNote,
          rawText: cleaned,
        };
      }
    } catch {
      // Fall through to plain prose paragraph alignment.
    }
  }

  const prose = cleaned.replace(/```[\s\S]*?```/g, '').trim() || cleaned;
  const translatedChunks = prose
    .split(/\n{2,}/)
    .map((chunk) => chunk.replace(/^\[P\d+\]\s*/, '').trim())
    .filter(Boolean);

  const aligned =
    sourceOriginals.length > 0
      ? alignParagraphTranslations(sourceOriginals, translatedChunks, 'ai-p')
      : translatedChunks.map((chunk, i) => ({
          id: `ai-p-${i + 1}`,
          original: chunk,
          translation: chunk,
        }));

  return {
    title: fallbackTitle,
    sourceLang: req.sourceLang,
    targetLang: req.targetLang,
    paragraphs: aligned,
    vocabulary: [],
    culturalNote: '',
    rawText: cleaned,
  };
}

export function buildGrammarDeepDiveMessages(
  req: GrammarDeepDiveRequest,
): readonly NimiLocalAppTextMessage[] {
  const srcMeta = getLanguageMeta(req.sourceLang);
  const tgtMeta = getLanguageMeta(req.targetLang);

  return [
    {
      role: 'system',
      text: [
        'You are Read Frog AI Grammar & Nuance Deep Explainer.',
        `Analyze the given ${srcMeta.name} sentence and explain it clearly in ${tgtMeta.name} (${tgtMeta.nativeName}).`,
        'Break down clause syntax, literal vs. natural phrasing, tone/register, cultural idioms, and 2-4 reusable expressions.',
        'Respond with a fenced ```json block matching:',
        '{"literalTranslation":"...","naturalTranslation":"...","toneAndRegister":"...","grammarBreakdown":[{"segment":"...","role":"clause/particle/tense/etc","explanation":"..."}],"culturalNuances":["..."],"keyExpressions":[{"word":"...","reading":"optional","translation":"...","partOfSpeech":"idiom|phrase|verb|noun|adjective|expression","contextSentence":"..."}]}',
      ].join('\n'),
    },
    {
      role: 'user',
      text: [
        `Sentence (${srcMeta.name}): ${req.sentence.trim()}`,
        req.contextParagraph ? `Surrounding paragraph: ${req.contextParagraph.trim()}` : '',
        `Explanation language: ${tgtMeta.name} (${req.targetLang})`,
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];
}

export function parseGrammarDeepDiveResponse(
  rawText: string,
  sentence: string,
): GrammarDeepDiveResult {
  const cleaned = rawText.trim();
  const jsonText = extractJsonBlock(cleaned);
  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const grammarBreakdown: GrammarPoint[] = [];
        if (Array.isArray(parsed.grammarBreakdown)) {
          for (const item of parsed.grammarBreakdown) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            const obj = item as Record<string, unknown>;
            const segment = typeof obj.segment === 'string' ? obj.segment.trim() : '';
            const role = typeof obj.role === 'string' ? obj.role.trim() : 'Grammar';
            const explanation =
              typeof obj.explanation === 'string' ? obj.explanation.trim() : '';
            if (segment && explanation) {
              grammarBreakdown.push({ segment, role, explanation });
            }
          }
        }

        return {
          sentence,
          literalTranslation:
            typeof parsed.literalTranslation === 'string' && parsed.literalTranslation.trim()
              ? parsed.literalTranslation.trim()
              : '',
          naturalTranslation:
            typeof parsed.naturalTranslation === 'string' && parsed.naturalTranslation.trim()
              ? parsed.naturalTranslation.trim()
              : cleaned.replace(/```[\s\S]*?```/g, '').trim() || sentence,
          toneAndRegister:
            typeof parsed.toneAndRegister === 'string' && parsed.toneAndRegister.trim()
              ? parsed.toneAndRegister.trim()
              : 'Neutral literary / conversational register.',
          grammarBreakdown: grammarBreakdown.slice(0, 8),
          culturalNuances: toStringArray(parsed.culturalNuances, 6),
          keyExpressions: parseExtractedVocabArray(parsed.keyExpressions, sentence),
          rawText: cleaned,
        };
      }
    } catch {
      // Fall through to prose fallback.
    }
  }

  const prose = cleaned.replace(/```[\s\S]*?```/g, '').trim() || cleaned;
  return {
    sentence,
    literalTranslation: '',
    naturalTranslation: prose,
    toneAndRegister: 'Contextual explanation generated from source sentence.',
    grammarBreakdown: [],
    culturalNuances: [],
    keyExpressions: [],
    rawText: cleaned,
  };
}

async function runTranslatorTextStream(options: {
  readonly feature: string;
  readonly messages: readonly NimiLocalAppTextMessage[];
  readonly signal?: AbortSignal;
  readonly onDelta?: (chunk: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<
  | { readonly status: 'completed'; readonly text: string }
  | { readonly status: 'connection-required' }
  | { readonly status: 'canceled' }
  | { readonly status: 'failed'; readonly message: string }
> {
  const requireFn = options.requireRuntimeFn ?? guardNimiRuntime;
  const runtime = await requireFn({
    feature: options.feature,
    action: 'ai',
    slotId: SLOT_TRANSLATOR,
    signal: options.signal,
  });

  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required' };
  }

  const { scope } = runtime;
  if (options.signal?.aborted || scope.signal.aborted) {
    return { status: 'canceled' };
  }

  let fullText = '';
  let aborted = false;

  const stream = await scope.client.ai.text.streamTurn({
    selection: { slotId: SLOT_TRANSLATOR },
    messages: options.messages,
  });

  const cancelStream = () => {
    aborted = true;
    void stream.cancel().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(cancelStream);
  options.signal?.addEventListener('abort', cancelStream, { once: true });
  scope.signal.addEventListener('abort', cancelStream, { once: true });

  try {
    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (aborted || options.signal?.aborted || scope.signal.aborted) {
        return { status: 'canceled' };
      }
      if (event.type === 'delta' && event.text) {
        fullText += event.text;
        options.onDelta?.(event.text, fullText);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'AI Bilingual Translator failed'}${hint}`,
        };
      } else if (event.type === 'completed') {
        return { status: 'completed', text: fullText };
      }
    }
    return aborted ? { status: 'canceled' } : { status: 'completed', text: fullText };
  } catch (error) {
    if (aborted || options.signal?.aborted || scope.signal.aborted) {
      return { status: 'canceled' };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
    };
  } finally {
    unregister();
    options.signal?.removeEventListener('abort', cancelStream);
    scope.signal.removeEventListener('abort', cancelStream);
  }
}

export async function streamBilingualTranslation(options: {
  readonly request: BilingualTranslationRequest;
  readonly signal?: AbortSignal;
  readonly onDelta?: (chunk: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<TranslatorStreamOutcome<BilingualTranslationResult>> {
  const result = await runTranslatorTextStream({
    feature: 'AI Bilingual Paragraph Translator & Vocabulary Extractor',
    messages: buildBilingualTranslationMessages(options.request),
    signal: options.signal,
    onDelta: options.onDelta,
    requireRuntimeFn: options.requireRuntimeFn,
  });

  if (result.status !== 'completed') return result;
  return {
    status: 'completed',
    data: parseBilingualTranslationResponse(result.text, options.request),
  };
}

export async function streamGrammarDeepDive(options: {
  readonly request: GrammarDeepDiveRequest;
  readonly signal?: AbortSignal;
  readonly onDelta?: (chunk: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<TranslatorStreamOutcome<GrammarDeepDiveResult>> {
  const result = await runTranslatorTextStream({
    feature: 'AI Grammar & Nuance Deep-Dive',
    messages: buildGrammarDeepDiveMessages(options.request),
    signal: options.signal,
    onDelta: options.onDelta,
    requireRuntimeFn: options.requireRuntimeFn,
  });

  if (result.status !== 'completed') return result;
  return {
    status: 'completed',
    data: parseGrammarDeepDiveResponse(result.text, options.request.sentence),
  };
}
