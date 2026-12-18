export type LanguageCode = 'en' | 'zh' | 'ja' | 'es' | 'fr' | 'de' | 'ko';

export type BilingualMode = 'inline' | 'split' | 'original';

export type MasteryStatus = 'new' | 'learning' | 'mastered';

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'idiom'
  | 'phrase'
  | 'expression';

export type ReviewRating = 'again' | 'good' | 'easy';

export interface ParagraphPair {
  readonly id: string;
  readonly original: string;
  readonly translation: string;
}

export interface Article {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly author?: string;
  readonly sourceLang: LanguageCode;
  readonly targetLang: LanguageCode;
  readonly difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  readonly tags: readonly string[];
  readonly paragraphs: readonly ParagraphPair[];
  readonly isSeeded: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface VocabEntry {
  readonly id: string;
  readonly word: string;
  readonly reading?: string;
  readonly translation: string;
  readonly contextSentence: string;
  readonly partOfSpeech: PartOfSpeech;
  readonly language: LanguageCode;
  readonly targetLanguage: LanguageCode;
  readonly mastery: MasteryStatus;
  readonly articleId?: string;
  readonly notes?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  // Spaced-repetition scheduling fields
  readonly intervalDays: number;
  readonly easeFactor: number;
  readonly repetitions: number;
  readonly lapses: number;
  readonly nextReviewAt: string;
  readonly lastReviewedAt?: string;
}

export interface ReviewStats {
  readonly streakDays: number;
  readonly bestStreakDays: number;
  readonly reviewedToday: number;
  readonly lastReviewDate: string | null; // YYYY-MM-DD local date
  readonly totalReviews: number;
}

export interface ReaderPreferences {
  readonly bilingualMode: BilingualMode;
  readonly hoverReveal: boolean;
  readonly fontSize: number; // 14..24 px
  readonly lineHeight: 1.5 | 1.75 | 2.0;
  readonly fontFamily: 'sans' | 'serif';
  readonly colorScheme: 'light' | 'dark';
}

export interface ReadFrogWorkspace {
  readonly version: 1;
  readonly articles: readonly Article[];
  readonly activeArticleId: string;
  readonly vocabulary: readonly VocabEntry[];
  readonly reviewStats: ReviewStats;
  readonly preferences: ReaderPreferences;
}

export interface TextToken {
  readonly text: string;
  readonly isWord: boolean;
  readonly normalized: string;
  readonly start: number;
  readonly end: number;
}
