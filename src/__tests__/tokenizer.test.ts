import { describe, expect, it } from 'vitest';
import {
  alignParagraphTranslations,
  extractSentenceAtOffset,
  inferTitleFromContent,
  normalizeTermKey,
  parseMarkdownOrTextToParagraphs,
  tokenizeParagraph,
} from '../reader/tokenizer';

describe('tokenizer & paragraph alignment', () => {
  it('parses Markdown and bilingual `||` pairs into clean aligned paragraphs', () => {
    const md = [
      '# Quiet Reading Notes',
      '',
      '> **Deep reading** slows the mind and invites [attention](https://example.com).',
      '',
      '---',
      '',
      'Bonjour le monde. || Hello world.',
    ].join('\n');

    expect(inferTitleFromContent(md)).toBe('Quiet Reading Notes');

    const pairs = parseMarkdownOrTextToParagraphs(md, 'test');
    expect(pairs).toHaveLength(3);
    expect(pairs[0]).toEqual({
      id: 'test-1',
      original: 'Quiet Reading Notes',
      translation: '',
    });
    expect(pairs[1].original).toBe('Deep reading slows the mind and invites attention.');
    expect(pairs[2]).toEqual({
      id: 'test-3',
      original: 'Bonjour le monde.',
      translation: 'Hello world.',
    });
  });

  it('aligns source and translated paragraph arrays 1-to-1 without dropping originals', () => {
    const aligned = alignParagraphTranslations(
      ['First paragraph.', 'Second paragraph.', 'Third paragraph.'],
      ['第一段。', '第二段。'],
      'aln',
    );
    expect(aligned).toHaveLength(3);
    expect(aligned[0].translation).toBe('第一段。');
    expect(aligned[1].translation).toBe('第二段。');
    expect(aligned[2].translation).toBe('');
  });

  it('tokenizes accented Spanish and apostrophe English words cleanly', () => {
    const tokens = tokenizeParagraph("La sobremesa entrañable doesn't rush.", 'es');
    const words = tokens.filter((t) => t.isWord).map((t) => t.normalized);
    expect(words).toEqual(['la', 'sobremesa', 'entrañable', "doesn't", 'rush']);
  });

  it('prefers longest-match known vocabulary in Japanese and Chinese tokenization', () => {
    const jpKnown = new Set(['路地裏', '喫茶店', '余韻']);
    const jpTokens = tokenizeParagraph('細い路地裏に老舗の喫茶店があり、余韻が残る。', 'ja', jpKnown);
    const jpWords = jpTokens.filter((t) => t.isWord).map((t) => t.text);
    expect(jpWords).toContain('路地裏');
    expect(jpWords).toContain('喫茶店');
    expect(jpWords).toContain('余韻');

    const zhKnown = new Set(['青石板', '留白', '意境']);
    const zhTokens = tokenizeParagraph('青石板路懂得留白与意境。', 'zh', zhKnown);
    const zhWords = zhTokens.filter((t) => t.isWord).map((t) => t.text);
    expect(zhWords).toContain('青石板');
    expect(zhWords).toContain('留白');
    expect(zhWords).toContain('意境');
  });

  it('extracts enclosing sentence accurately for English and CJK punctuation', () => {
    const en = 'First sentence here. Notice the subtle cadence! Third sentence.';
    const idx = en.indexOf('cadence');
    expect(extractSentenceAtOffset(en, idx)).toBe('Notice the subtle cadence!');

    const zh = '清明前后的江南多烟雨。传统园林讲究留白。';
    const zhIdx = zh.indexOf('留白');
    expect(extractSentenceAtOffset(zh, zhIdx)).toBe('传统园林讲究留白。');

    expect(normalizeTermKey('  “Sobremesa!” ', 'es')).toBe('sobremesa');
  });
});
