import type { LanguageCode, ParagraphPair, TextToken } from './types';

/**
 * Normalize a word or phrase for deduplication and highlight lookup.
 */
export function normalizeTermKey(word: string, language?: LanguageCode): string {
  const cleaned = word
    .trim()
    .replace(/^[“”"'「」『』《》【】()[\].,!?;:¡¿。、！？；：—–-]+/, '')
    .replace(/[“”"'「」『』《》【】()[\].,!?;:¡¿。、！？；：—–-]+$/, '')
    .replace(/\s+/g, ' ');
  if (language === 'zh' || language === 'ja' || language === 'ko') {
    return cleaned;
  }
  return cleaned.toLowerCase();
}

/**
 * Strip common Markdown syntax into clean readable paragraphs while preserving
 * natural prose structure. Supports optional `original || translation` bilingual lines.
 */
export function parseMarkdownOrTextToParagraphs(
  rawInput: string,
  idPrefix = 'p',
): ParagraphPair[] {
  const normalized = rawInput.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  // Split by blank lines first
  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const pairs: ParagraphPair[] = [];
  let idx = 0;

  for (const block of blocks) {
    // Skip pure horizontal rules
    if (/^[-*_]{3,}$/.test(block)) continue;

    // Clean Markdown inline & heading syntax
    const cleanedBlock = block
      .split('\n')
      .map((line) =>
        line
          .replace(/^#{1,6}\s+/, '')
          .replace(/^>\s?/, '')
          .replace(/^[-*+]\s+/, '')
          .replace(/^\d+\.\s+/, '')
          .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          .replace(/`([^`]+)`/g, '$1')
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .replace(/__([^_]+)__/g, '$1')
          .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1')
          .trim(),
      )
      .filter(Boolean)
      .join(' ');

    if (!cleanedBlock) continue;

    // Support explicit bilingual separator `||` for pasted bilingual paragraphs
    const splitIdx = cleanedBlock.indexOf('||');
    if (splitIdx > 0) {
      const original = cleanedBlock.slice(0, splitIdx).trim();
      const translation = cleanedBlock.slice(splitIdx + 2).trim();
      if (original) {
        idx += 1;
        pairs.push({
          id: `${idPrefix}-${idx}`,
          original,
          translation,
        });
      }
      continue;
    }

    idx += 1;
    pairs.push({
      id: `${idPrefix}-${idx}`,
      original: cleanedBlock,
      translation: '',
    });
  }

  return pairs;
}

/**
 * Align an array of source paragraphs with an array of translated paragraphs.
 * Guarantees 1-to-1 length alignment without dropping source content.
 */
export function alignParagraphTranslations(
  originals: readonly string[],
  translations: readonly string[],
  idPrefix = 'p',
): ParagraphPair[] {
  const cleanOriginals = originals.map((s) => s.trim()).filter(Boolean);
  const cleanTranslations = translations.map((s) => s.trim());

  return cleanOriginals.map((original, index) => ({
    id: `${idPrefix}-${index + 1}`,
    original,
    translation: cleanTranslations[index] ?? '',
  }));
}

/**
 * Extract the best title from raw Markdown (first `# Heading`) or fall back to
 * a clean truncated snippet of the first paragraph.
 */
export function inferTitleFromContent(rawInput: string, fallback = 'Untitled Reading'): string {
  const normalized = rawInput.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return fallback;

  const headingMatch = normalized.match(/^#{1,3}\s+(.+)$/m);
  if (headingMatch?.[1]?.trim()) {
    return headingMatch[1].trim().slice(0, 96);
  }

  const firstLine = normalized
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !/^[-*_]{3,}$/.test(line));
  if (!firstLine) return fallback;

  const plain = firstLine.replace(/\|\|.*$/, '').trim();
  return plain.length > 64 ? `${plain.slice(0, 61)}…` : plain;
}

/**
 * Multi-script tokenizer producing clickable word/phrase tokens for English,
 * Spanish/Latin, Japanese (kanji/katakana/hiragana runs), Chinese (known-term
 * longest-match + 2-char / phrase segmentation), and Korean.
 */
export function tokenizeParagraph(
  text: string,
  language: LanguageCode,
  knownTerms: ReadonlySet<string> = new Set(),
): TextToken[] {
  if (!text) return [];

  if (language === 'zh') {
    return tokenizeChinese(text, knownTerms);
  }
  if (language === 'ja') {
    return tokenizeJapanese(text, knownTerms);
  }
  return tokenizeSpaceDelimited(text, language);
}

function tokenizeSpaceDelimited(text: string, language: LanguageCode): TextToken[] {
  const tokens: TextToken[] = [];
  // Matches Unicode letter words including internal apostrophes/hyphens (e.g., don't, well-crafted, l'art)
  const regex = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const gap = text.slice(lastIndex, match.index);
      tokens.push({
        text: gap,
        isWord: false,
        normalized: '',
        start: lastIndex,
        end: match.index,
      });
    }
    const word = match[0];
    tokens.push({
      text: word,
      isWord: true,
      normalized: normalizeTermKey(word, language),
      start: match.index,
      end: match.index + word.length,
    });
    lastIndex = match.index + word.length;
  }

  if (lastIndex < text.length) {
    tokens.push({
      text: text.slice(lastIndex),
      isWord: false,
      normalized: '',
      start: lastIndex,
      end: text.length,
    });
  }

  return tokens;
}

const HAN_CHAR = /[\u4e00-\u9fff]/;
const JP_KANJI = /[\u4e00-\u9fff々]/;
const JP_KATAKANA = /[\u30a0-\u30ffー]/;
const JP_HIRAGANA = /[\u3040-\u309f]/;
const LATIN_OR_DIGIT = /[A-Za-z0-9]/;

function matchLongestKnownTerm(
  text: string,
  pos: number,
  knownTerms: ReadonlySet<string>,
  maxLen = 8,
): string | null {
  if (knownTerms.size === 0) return null;
  const limit = Math.min(maxLen, text.length - pos);
  for (let len = limit; len >= 2; len -= 1) {
    const slice = text.slice(pos, pos + len);
    if (knownTerms.has(slice)) {
      return slice;
    }
  }
  return null;
}

function tokenizeChinese(text: string, knownTerms: ReadonlySet<string>): TextToken[] {
  const tokens: TextToken[] = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Prefer longest match from saved/glossary vocabulary first
    const known = matchLongestKnownTerm(text, i, knownTerms);
    if (known) {
      tokens.push({
        text: known,
        isWord: true,
        normalized: known,
        start: i,
        end: i + known.length,
      });
      i += known.length;
      continue;
    }

    if (HAN_CHAR.test(ch)) {
      // Group 2-char Han compounds unless the next char starts a known term or isn't Han
      let len = 1;
      if (i + 1 < text.length && HAN_CHAR.test(text[i + 1])) {
        const nextKnown = matchLongestKnownTerm(text, i + 1, knownTerms);
        if (!nextKnown) {
          len = 2;
        }
      }
      const chunk = text.slice(i, i + len);
      tokens.push({
        text: chunk,
        isWord: true,
        normalized: chunk,
        start: i,
        end: i + len,
      });
      i += len;
      continue;
    }

    if (LATIN_OR_DIGIT.test(ch)) {
      let j = i + 1;
      while (j < text.length && LATIN_OR_DIGIT.test(text[j])) j += 1;
      const chunk = text.slice(i, j);
      tokens.push({
        text: chunk,
        isWord: true,
        normalized: chunk.toLowerCase(),
        start: i,
        end: j,
      });
      i = j;
      continue;
    }

    // Punctuation or whitespace
    let j = i + 1;
    while (j < text.length && !HAN_CHAR.test(text[j]) && !LATIN_OR_DIGIT.test(text[j])) {
      j += 1;
    }
    tokens.push({
      text: text.slice(i, j),
      isWord: false,
      normalized: '',
      start: i,
      end: j,
    });
    i = j;
  }

  return tokens;
}

function tokenizeJapanese(text: string, knownTerms: ReadonlySet<string>): TextToken[] {
  const tokens: TextToken[] = [];
  let i = 0;

  while (i < text.length) {
    const known = matchLongestKnownTerm(text, i, knownTerms);
    if (known) {
      tokens.push({
        text: known,
        isWord: true,
        normalized: known,
        start: i,
        end: i + known.length,
      });
      i += known.length;
      continue;
    }

    const ch = text[i];

    if (JP_KANJI.test(ch)) {
      let j = i + 1;
      while (j < text.length && JP_KANJI.test(text[j]) && !matchLongestKnownTerm(text, j, knownTerms)) {
        j += 1;
      }
      const chunk = text.slice(i, j);
      tokens.push({
        text: chunk,
        isWord: true,
        normalized: chunk,
        start: i,
        end: j,
      });
      i = j;
      continue;
    }

    if (JP_KATAKANA.test(ch)) {
      let j = i + 1;
      while (j < text.length && JP_KATAKANA.test(text[j])) j += 1;
      const chunk = text.slice(i, j);
      tokens.push({
        text: chunk,
        isWord: true,
        normalized: chunk,
        start: i,
        end: j,
      });
      i = j;
      continue;
    }

    if (JP_HIRAGANA.test(ch)) {
      let j = i + 1;
      while (
        j < text.length &&
        JP_HIRAGANA.test(text[j]) &&
        j - i < 4 &&
        !matchLongestKnownTerm(text, j, knownTerms)
      ) {
        j += 1;
      }
      const chunk = text.slice(i, j);
      tokens.push({
        text: chunk,
        isWord: true,
        normalized: chunk,
        start: i,
        end: j,
      });
      i = j;
      continue;
    }

    if (LATIN_OR_DIGIT.test(ch)) {
      let j = i + 1;
      while (j < text.length && LATIN_OR_DIGIT.test(text[j])) j += 1;
      const chunk = text.slice(i, j);
      tokens.push({
        text: chunk,
        isWord: true,
        normalized: chunk.toLowerCase(),
        start: i,
        end: j,
      });
      i = j;
      continue;
    }

    tokens.push({
      text: ch,
      isWord: false,
      normalized: '',
      start: i,
      end: i + 1,
    });
    i += 1;
  }

  return tokens;
}

/**
 * Extract the sentence enclosing character index `offset` in a paragraph.
 */
export function extractSentenceAtOffset(paragraph: string, offset: number): string {
  const trimmed = paragraph.trim();
  if (!trimmed) return '';

  const safeOffset = Math.max(0, Math.min(offset, trimmed.length - 1));
  const boundaryRe = /[.!?。！？]/;

  let start = 0;
  for (let i = safeOffset - 1; i >= 0; i -= 1) {
    if (boundaryRe.test(trimmed[i])) {
      start = i + 1;
      break;
    }
  }

  let end = trimmed.length;
  for (let i = safeOffset; i < trimmed.length; i += 1) {
    if (boundaryRe.test(trimmed[i])) {
      end = i + 1;
      break;
    }
  }

  return trimmed.slice(start, end).trim() || trimmed;
}
