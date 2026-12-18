import type {
  Article,
  LanguageCode,
  PartOfSpeech,
  ReaderPreferences,
  ReadFrogWorkspace,
  ReviewStats,
  VocabEntry,
} from './types';

export interface GlossaryHint {
  readonly word: string;
  readonly reading?: string;
  readonly translation: string;
  readonly partOfSpeech: PartOfSpeech;
  readonly language: LanguageCode;
  readonly targetLanguage: LanguageCode;
}

const SEED_TIMESTAMP = '2026-03-15T09:00:00.000Z';

export const STARTER_ARTICLES: readonly Article[] = [
  {
    id: 'starter-en-zh-deep-reading',
    title: 'The Quiet Art of Deep Reading in an Age of Skimming',
    subtitle: 'Why slowing down beside a second language turns fleeting words into lasting fluency',
    author: 'Read Frog Editorial',
    sourceLang: 'en',
    targetLang: 'zh',
    difficulty: 'Intermediate',
    tags: ['Language Learning', 'Cognition', 'Essay'],
    isSeeded: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
    paragraphs: [
      {
        id: 'en-zh-p1',
        original:
          'Modern screens reward speed above almost every other habit. We glance at headlines, skim bullet points, and hop between tabs before a single sentence has time to settle in memory.',
        translation:
          '现代屏幕几乎把速度置于所有习惯之上。我们匆匆扫过标题、略读要点，在一句话还没来得及沉淀进记忆之前，就已经跳到了下一个标签页。',
      },
      {
        id: 'en-zh-p2',
        original:
          'Yet acquiring a foreign language asks for the opposite rhythm. When an unfamiliar idiom appears inside a compelling story, pausing for five seconds to notice its cadence and tone does far more than memorizing an isolated list.',
        translation:
          '然而，习得一门外语恰恰需要相反的节奏。当一个陌生的惯用语出现在引人入胜的故事里，停顿五秒去体会它的韵律与语气，远比死记硬背孤立的单词表更有成效。',
      },
      {
        id: 'en-zh-p3',
        original:
          'Bilingual paragraph pairing removes the friction that usually breaks immersion. Instead of abandoning the page to wrestle with three dictionary tabs, your eyes glide smoothly from original prose to meaning and right back into the narrative.',
        translation:
          '双语段落对照消除了常常打断沉浸感的阻力。你不必离开页面去和三个词典标签页较劲，视线可以从原文顺畅地滑向译文，再立刻回到叙事之中。',
      },
      {
        id: 'en-zh-p4',
        original:
          'Over weeks of unhurried reading, phrases that once felt opaque begin to shimmer with intuition. Fluency rarely arrives in a single dramatic leap; it accumulates quietly, one well-savoring paragraph at a time.',
        translation:
          '经过数周不疾不徐的阅读，曾经晦涩难懂的表达会渐渐闪现出语感的光泽。流利很少在某个戏剧性的瞬间降临；它总是在一次次细细品味的段落间悄然累积。',
      },
    ],
  },
  {
    id: 'starter-ja-en-kyoto-kissaten',
    title: '京都の路地裏と、季節を味わう喫茶店文化',
    subtitle: 'Kyoto’s Back-Alley Kissaten and the Quiet Ritual of Tasting the Seasons',
    author: 'Read Frog Culture Notes',
    sourceLang: 'ja',
    targetLang: 'en',
    difficulty: 'Intermediate',
    tags: ['Culture', 'Kyoto', 'Coffee'],
    isSeeded: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
    paragraphs: [
      {
        id: 'ja-en-p1',
        original:
          '大通りの賑わいから一歩だけ細い路地裏へ入ると、京都の空気はふっと静けさを取り戻す。木造の町家が並ぶ軒先に、小さな木の看板を掲げた老舗の喫茶店がひっそりと佇んでいる。',
        translation:
          'Step just once off the lively avenue into a narrow back alley, and Kyoto’s air abruptly regains its stillness. Beneath the eaves of wooden machiya townhouses, a long-standing kissaten with a modest wooden sign stands quietly tucked away.',
      },
      {
        id: 'ja-en-p2',
        original:
          '扉を開けると、深煎り珈琲の香ばしい香りと古いジャズの音色が優しく迎えてくれる。店主は急ぐことなく、一杯ごとにネルドリップで丁寧にお湯を注ぎ、時間の流れまで穏やかに整えていく。',
        translation:
          'Open the door, and the roasted aroma of dark coffee and the timbre of vintage jazz gently greet you. Without hurrying, the proprietor carefully pours hot water through a cloth drip filter cup by cup, smoothing even the pace of time itself.',
      },
      {
        id: 'ja-en-p3',
        original:
          '窓の外の庭では、春は淡い桜の花びらが舞い、秋には紅葉が苔の上を鮮やかに染める。季節感を大切にするこの街では、珈琲の苦味さえも移ろう景色の余韻と溶け合っている。',
        translation:
          'In the garden outside the window, pale cherry petals drift in spring, and autumn maple leaves paint the moss in vivid crimson. In a city that cherishes a sense of the seasons, even the bitterness of coffee blends with the lingering resonance of the shifting scenery.',
      },
      {
        id: 'ja-en-p4',
        original:
          'スマートフォンを伏せて湯気の立つカップを両手で包むとき、旅人はただの観光客ではなく、その土地の暮らしを束の間分かち合う隣人になる。',
        translation:
          'When you place your smartphone face down and cup the steaming porcelain in both hands, you cease to be a mere tourist and become, for a fleeting moment, a neighbor sharing in the life of the place.',
      },
    ],
  },
  {
    id: 'starter-es-en-sobremesa',
    title: 'Las sobremesas largas y el ritmo de las plazas mediterráneas',
    subtitle: 'Long Table Conversations and the Unhurried Pulse of Mediterranean Plazas',
    author: 'Cuadernos de Lectura',
    sourceLang: 'es',
    targetLang: 'en',
    difficulty: 'Intermediate',
    tags: ['Lifestyle', 'Spain', 'Conversation'],
    isSeeded: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
    paragraphs: [
      {
        id: 'es-en-p1',
        original:
          'En muchas ciudades del Mediterráneo, el almuerzo no termina cuando se retiran los platos. Al contrario, entonces comienza la sobremesa: ese espacio entrañable donde el café se enfría sin prisa mientras la conversación toma vuelo.',
        translation:
          'In many Mediterranean cities, lunch does not end when the plates are cleared. On the contrary, that is when the sobremesa begins: that cherished interval where coffee cools unhurriedly while conversation takes flight.',
      },
      {
        id: 'es-en-p2',
        original:
          'Al caer el atardecer, las plazas se llenan de un bullicio amable. Niños que corren junto a la fuente, abuelos que debaten en los bancos de piedra y vecinos que se saludan desde los balcones tejen una coreografía cotidiana.',
        translation:
          'As dusk settles, the plazas fill with an amiable bustle. Children racing beside the fountain, grandparents debating on stone benches, and neighbors greeting one another from balconies weave an everyday choreography.',
      },
      {
        id: 'es-en-p3',
        original:
          'Quien aprende español a través de estas escenas descubre que las palabras llevan temperatura. Una tertulia no es simplemente una reunión; es el arte compartido de escuchar, interrumpirse con cariño y reírse de lo imprevisto.',
        translation:
          'Anyone learning Spanish through these scenes discovers that words carry warmth. A tertulia is not merely a gathering; it is the shared art of listening, interrupting with affection, and laughing at the unexpected.',
      },
      {
        id: 'es-en-p4',
        original:
          'Quizá por eso volver a casa tras una tarde así deja una serenidad duradera: recordar que el tiempo mejor aprovechado suele ser el que no se mide con un cronómetro.',
        translation:
          'Perhaps that is why walking home after such an afternoon leaves a lasting serenity: the reminder that time best spent is usually the time nobody measures with a stopwatch.',
      },
    ],
  },
  {
    id: 'starter-zh-en-jiangnan-lanes',
    title: '江南雨巷与当代城市里的慢生活哲学',
    subtitle: 'Rainy Lanes of Jiangnan and the Philosophy of Slow Living in Modern Cities',
    author: '陪读蛙文集',
    sourceLang: 'zh',
    targetLang: 'en',
    difficulty: 'Intermediate',
    tags: ['Aesthetics', 'Architecture', 'Mindfulness'],
    isSeeded: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
    paragraphs: [
      {
        id: 'zh-en-p1',
        original:
          '清明前后的江南，总有一场细密而温和的烟雨。青石板路被雨水洗得微微发亮，白墙黛瓦在薄雾里显出几分水墨画般的雅致与克制。',
        translation:
          'Around Qingming in Jiangnan, a fine and gentle misty rain almost always arrives. The bluestone flagstones glisten softly from the rain, and whitewashed walls with dark-tile roofs take on the understated elegance of an ink-wash painting in the thin fog.',
      },
      {
        id: 'zh-en-p2',
        original:
          '传统园林最动人的设计，并不在于堆砌昂贵的装饰，而在于懂得留白。一扇漏窗框住半枝修竹，几步回廊把喧嚣隔在墙外，让人的呼吸自然地慢下来。',
        translation:
          'The most moving craft of classical gardens lies not in piling up costly ornaments, but in knowing how to leave breathing room. A lattice window frames half a branch of slender bamboo, and a winding corridor keeps the clamor outside the wall so one’s breathing slows down naturally.',
      },
      {
        id: 'zh-en-p3',
        original:
          '如今我们生活在地铁与即时消息交织的快节奏都市里，仍然可以在书桌一角营造这样的意境：泡一壶清茶，读几页外语散文，把片刻的专注留给自己。',
        translation:
          'Today, even living in fast-paced cities woven together by subways and instant messages, we can still cultivate that quiet atmosphere at a corner of our desk: steep a pot of clear tea, read a few pages of foreign prose, and keep a pocket of focus for ourselves.',
      },
      {
        id: 'zh-en-p4',
        original:
          '所谓从容，并不是逃离现代世界，而是在奔涌的信息流中，依然保有一份细细辨认字句与感受四季的定力。',
        translation:
          'True composure is not escaping the modern world; it is preserving, amidst the rushing stream of information, the steadiness to savor words closely and notice the turning of the seasons.',
      },
    ],
  },
];

/**
 * Curated glossary hints so clicking notable words in starter articles offers
 * immediate, authentic translations & readings offline (user can edit freely).
 */
export const STARTER_GLOSSARY: readonly GlossaryHint[] = [
  // English -> Chinese
  { word: 'cadence', reading: '/ˈkeɪ.dəns/', translation: '韵律；节奏起伏', partOfSpeech: 'noun', language: 'en', targetLanguage: 'zh' },
  { word: 'immersion', reading: '/ɪˈmɜːr.ʒən/', translation: '沉浸；沉浸式体验', partOfSpeech: 'noun', language: 'en', targetLanguage: 'zh' },
  { word: 'opaque', reading: '/oʊˈpeɪk/', translation: '晦涩难懂的；不透明的', partOfSpeech: 'adjective', language: 'en', targetLanguage: 'zh' },
  { word: 'shimmer', reading: '/ˈʃɪm.ər/', translation: '闪烁微光；隐约浮现', partOfSpeech: 'verb', language: 'en', targetLanguage: 'zh' },
  { word: 'compelling', reading: '/kəmˈpel.ɪŋ/', translation: '引人入胜的；扣人心弦的', partOfSpeech: 'adjective', language: 'en', targetLanguage: 'zh' },
  { word: 'accumulates', reading: '/əˈkjuː.mjʊ.leɪts/', translation: '逐渐累积；积淀', partOfSpeech: 'verb', language: 'en', targetLanguage: 'zh' },
  { word: 'friction', reading: '/ˈfrɪk.ʃən/', translation: '阻力；摩擦', partOfSpeech: 'noun', language: 'en', targetLanguage: 'zh' },
  { word: 'unhurried', reading: '/ʌnˈhɜːr.id/', translation: '不慌不忙的；从容的', partOfSpeech: 'adjective', language: 'en', targetLanguage: 'zh' },
  { word: 'idiom', reading: '/ˈɪd.i.əm/', translation: '惯用语；成语', partOfSpeech: 'noun', language: 'en', targetLanguage: 'zh' },
  { word: 'intuition', reading: '/ˌɪn.tuˈɪʃ.ən/', translation: '直觉；语感', partOfSpeech: 'noun', language: 'en', targetLanguage: 'zh' },

  // Japanese -> English
  { word: '路地裏', reading: 'ろじうら (rojiura)', translation: 'back alley; narrow side lane', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '喫茶店', reading: 'きっさてん (kissaten)', translation: 'traditional Japanese coffeehouse', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '老舗', reading: 'しにせ (shinise)', translation: 'long-established shop', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '丁寧', reading: 'ていねい (teinei)', translation: 'careful, attentive, polite', partOfSpeech: 'adjective', language: 'ja', targetLanguage: 'en' },
  { word: '季節感', reading: 'きせつかん (kisetsukan)', translation: 'sense of the seasons', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '余韻', reading: 'よいん (yoin)', translation: 'lingering resonance; afterglow', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '珈琲', reading: 'コーヒー (kōhī)', translation: 'coffee (classical kanji spelling)', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '静けさ', reading: 'しずけさ (shizukesa)', translation: 'quietness; stillness', partOfSpeech: 'noun', language: 'ja', targetLanguage: 'en' },
  { word: '束の間', reading: 'つかのま (tsukanoma)', translation: 'a fleeting moment; brief spell', partOfSpeech: 'expression', language: 'ja', targetLanguage: 'en' },

  // Spanish -> English
  { word: 'sobremesa', reading: 'so-bre-ME-sa', translation: 'lingering table conversation after a meal', partOfSpeech: 'noun', language: 'es', targetLanguage: 'en' },
  { word: 'entrañable', reading: 'en-tra-ÑA-ble', translation: 'endearing, heartwarming, deeply cherished', partOfSpeech: 'adjective', language: 'es', targetLanguage: 'en' },
  { word: 'atardecer', reading: 'a-tar-de-CER', translation: 'dusk; late afternoon sunset', partOfSpeech: 'noun', language: 'es', targetLanguage: 'en' },
  { word: 'bullicio', reading: 'bu-LLI-cio', translation: 'lively bustle; cheerful hubbub', partOfSpeech: 'noun', language: 'es', targetLanguage: 'en' },
  { word: 'tertulia', reading: 'ter-TU-lia', translation: 'informal social or literary gathering & chat', partOfSpeech: 'noun', language: 'es', targetLanguage: 'en' },
  { word: 'cotidiana', reading: 'co-ti-DIA-na', translation: 'everyday; daily (feminine)', partOfSpeech: 'adjective', language: 'es', targetLanguage: 'en' },
  { word: 'imprevisto', reading: 'im-pre-VIS-to', translation: 'the unexpected; unforeseen turn', partOfSpeech: 'noun', language: 'es', targetLanguage: 'en' },
  { word: 'serenidad', reading: 'se-re-ni-DAD', translation: 'serenity; calm composure', partOfSpeech: 'noun', language: 'es', targetLanguage: 'en' },

  // Chinese -> English
  { word: '烟雨', reading: 'yān yǔ', translation: 'misty drizzle; fine vaporous rain', partOfSpeech: 'noun', language: 'zh', targetLanguage: 'en' },
  { word: '雅致', reading: 'yǎ zhì', translation: 'refined, tasteful, understated elegance', partOfSpeech: 'adjective', language: 'zh', targetLanguage: 'en' },
  { word: '留白', reading: 'liú bái', translation: 'intentional negative space; breathing room in art or life', partOfSpeech: 'noun', language: 'zh', targetLanguage: 'en' },
  { word: '意境', reading: 'yì jìng', translation: 'artistic atmosphere; evocative mood', partOfSpeech: 'noun', language: 'zh', targetLanguage: 'en' },
  { word: '从容', reading: 'cóng róng', translation: 'unhurried composure; calm poise', partOfSpeech: 'adjective', language: 'zh', targetLanguage: 'en' },
  { word: '定力', reading: 'dìng lì', translation: 'inner steadiness; mental resolve', partOfSpeech: 'noun', language: 'zh', targetLanguage: 'en' },
  { word: '喧嚣', reading: 'xuān xiāo', translation: 'clamor; urban bustle and noise', partOfSpeech: 'noun', language: 'zh', targetLanguage: 'en' },
  { word: '青石板', reading: 'qīng shí bǎn', translation: 'bluestone flagstones', partOfSpeech: 'noun', language: 'zh', targetLanguage: 'en' },
];

export function lookupGlossaryHint(
  normalizedWord: string,
  language: LanguageCode,
): GlossaryHint | undefined {
  return STARTER_GLOSSARY.find(
    (entry) =>
      entry.language === language &&
      entry.word.toLowerCase() === normalizedWord.toLowerCase(),
  );
}

export function createStarterVocabulary(now: Date = new Date()): VocabEntry[] {
  const dueNow = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const future3d = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const future10d = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'vocab-seed-1',
      word: 'cadence',
      reading: '/ˈkeɪ.dəns/',
      translation: '韵律；节奏起伏',
      contextSentence:
        'When an unfamiliar idiom appears inside a compelling story, pausing for five seconds to notice its cadence and tone does far more than memorizing an isolated list.',
      partOfSpeech: 'noun',
      language: 'en',
      targetLanguage: 'zh',
      mastery: 'new',
      articleId: 'starter-en-zh-deep-reading',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      lapses: 0,
      nextReviewAt: dueNow,
    },
    {
      id: 'vocab-seed-2',
      word: 'opaque',
      reading: '/oʊˈpeɪk/',
      translation: '晦涩难懂的；不透明的',
      contextSentence:
        'Over weeks of unhurried reading, phrases that once felt opaque begin to shimmer with intuition.',
      partOfSpeech: 'adjective',
      language: 'en',
      targetLanguage: 'zh',
      mastery: 'learning',
      articleId: 'starter-en-zh-deep-reading',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 1,
      lapses: 0,
      nextReviewAt: dueNow,
    },
    {
      id: 'vocab-seed-3',
      word: '路地裏',
      reading: 'ろじうら (rojiura)',
      translation: 'back alley; narrow side lane',
      contextSentence:
        '大通りの賑わいから一歩だけ細い路地裏へ入ると、京都の空気はふっと静けさを取り戻す。',
      partOfSpeech: 'noun',
      language: 'ja',
      targetLanguage: 'en',
      mastery: 'new',
      articleId: 'starter-ja-en-kyoto-kissaten',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      lapses: 0,
      nextReviewAt: dueNow,
    },
    {
      id: 'vocab-seed-4',
      word: '余韻',
      reading: 'よいん (yoin)',
      translation: 'lingering resonance; afterglow',
      contextSentence:
        '季節感を大切にするこの街では、珈琲の苦味さえも移ろう景色の余韻と溶け合っている。',
      partOfSpeech: 'noun',
      language: 'ja',
      targetLanguage: 'en',
      mastery: 'learning',
      articleId: 'starter-ja-en-kyoto-kissaten',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 3,
      easeFactor: 2.54,
      repetitions: 2,
      lapses: 0,
      nextReviewAt: future3d,
    },
    {
      id: 'vocab-seed-5',
      word: 'sobremesa',
      reading: 'so-bre-ME-sa',
      translation: 'lingering table conversation after a meal',
      contextSentence:
        'Al contrario, entonces comienza la sobremesa: ese espacio entrañable donde el café se enfría sin prisa mientras la conversación toma vuelo.',
      partOfSpeech: 'noun',
      language: 'es',
      targetLanguage: 'en',
      mastery: 'new',
      articleId: 'starter-es-en-sobremesa',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      lapses: 0,
      nextReviewAt: dueNow,
    },
    {
      id: 'vocab-seed-6',
      word: 'tertulia',
      reading: 'ter-TU-lia',
      translation: 'informal social or literary gathering & chat',
      contextSentence:
        'Una tertulia no es simplemente una reunión; es el arte compartido de escuchar, interrumpirse con cariño y reírse de lo imprevisto.',
      partOfSpeech: 'noun',
      language: 'es',
      targetLanguage: 'en',
      mastery: 'mastered',
      articleId: 'starter-es-en-sobremesa',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 10,
      easeFactor: 2.65,
      repetitions: 3,
      lapses: 0,
      nextReviewAt: future10d,
    },
    {
      id: 'vocab-seed-7',
      word: '留白',
      reading: 'liú bái',
      translation: 'intentional negative space; breathing room in art or life',
      contextSentence:
        '传统园林最动人的设计，并不在于堆砌昂贵的装饰，而在于懂得留白。',
      partOfSpeech: 'noun',
      language: 'zh',
      targetLanguage: 'en',
      mastery: 'learning',
      articleId: 'starter-zh-en-jiangnan-lanes',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 1,
      lapses: 0,
      nextReviewAt: dueNow,
    },
    {
      id: 'vocab-seed-8',
      word: '意境',
      reading: 'yì jìng',
      translation: 'artistic atmosphere; evocative mood',
      contextSentence:
        '如今我们生活在地铁与即时消息交织的快节奏都市里，仍然可以在书桌一角营造这样的意境：泡一壶清茶，读几页外语散文，把片刻的专注留给自己。',
      partOfSpeech: 'noun',
      language: 'zh',
      targetLanguage: 'en',
      mastery: 'mastered',
      articleId: 'starter-zh-en-jiangnan-lanes',
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      intervalDays: 12,
      easeFactor: 2.7,
      repetitions: 4,
      lapses: 0,
      nextReviewAt: future10d,
    },
  ];
}

export const DEFAULT_PREFERENCES: ReaderPreferences = {
  bilingualMode: 'inline',
  hoverReveal: false,
  fontSize: 17,
  lineHeight: 1.75,
  fontFamily: 'sans',
  colorScheme: 'light',
};

export const DEFAULT_REVIEW_STATS: ReviewStats = {
  streakDays: 0,
  bestStreakDays: 0,
  reviewedToday: 0,
  lastReviewDate: null,
  totalReviews: 0,
};

export function createInitialWorkspace(now: Date = new Date()): ReadFrogWorkspace {
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  return {
    version: 1,
    articles: [...STARTER_ARTICLES],
    activeArticleId: STARTER_ARTICLES[0].id,
    vocabulary: createStarterVocabulary(now),
    reviewStats: { ...DEFAULT_REVIEW_STATS },
    preferences: {
      ...DEFAULT_PREFERENCES,
      colorScheme: prefersDark ? 'dark' : 'light',
    },
  };
}
