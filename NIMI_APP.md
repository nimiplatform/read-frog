# Read Frog

Read foreign articles with paired bilingual translations, save unfamiliar words in context, and review them on a spaced-repetition flashcard schedule—ready to use immediately offline with no login wall.

## What you can do today

- **Read in Three Bilingual Layouts**: Open any of the four built-in starter articles (**English → 中文**, **Japanese → English**, **Spanish → English**, and **中文 → English**) or paste/import your own plain text or Markdown article. Switch instantaneously between **Inline Paragraph Pairing** (original + translation stacked per paragraph), **Side-by-Side Split**, and **Original Only** with hover-reveal translation and adjustable font size and line height.
- **Click Words & Phrases to Build Your Vocabulary Bank**: Click any word in a paragraph (or highlight a phrase) to inspect its contextual sentence, edit or accept its translation and part of speech, set its mastery status (`new`, `learning`, or `mastered`), and save it directly into your **Personal Vocabulary Bank**. Saved terms stay subtly highlighted inside the reader.
- **Organize & Export Vocabulary**: Filter your saved words by language, mastery status, or search text, add or update entries inline, and export your collection as standard **CSV** or **Anki TSV** for external flashcard decks.
- **Practice with Spaced-Repetition Flashcards**: Run interactive flip-card review sessions with **Again**, **Good**, and **Easy** ratings that calculate each card's next review interval, ease factor, mastery progression, and daily study streak.
- **Use Nimi AI on demand**:
  - **AI Bilingual Translator & Vocabulary Extractor**: Open the on-demand AI Translator drawer to translate the active article or newly pasted foreign text paragraph-by-paragraph into your chosen target language and extract 4–6 key idioms and vocabulary items, then apply both the translations and extracted vocabulary to the Reader and Vocabulary Bank in one click.
  - **Grammar & Nuance Deep-Dive**: Highlight or enter any sentence to break down its literal vs. natural translation, clause syntax, tone and register, and cultural idioms.
- **Connect across local Nimi Apps**:
  - **Provide Vocabulary Bank data (`io.github.nimiplatform.read-frog.vocabulary.v1`)**: When permitted in Nimi Home Integrations, other local Nimi apps can query your saved vocabulary (`vocabulary.list_terms`) and study progress statistics (`vocabulary.get_stats`).

## Setup and sign-in

- No sign-in or Nimi PC connection is required to read bilingual articles, import Markdown or plain-text passages, inspect and save vocabulary, export CSV/Anki TSV, or complete flashcard reviews.
- Connecting to Nimi PC is requested only on demand when you run the **AI Bilingual Translator & Deep Explainer** (`translator` text generation slot). Models are chosen in Nimi Center, and cross-app integration permissions are managed in Nimi Home Integrations.

## Data and storage

- Your article library, custom imported passages, personal vocabulary bank, flashcard review schedule, daily study streak, and reading typography preferences are stored locally in your browser's `localStorage` so your reading workspace stays private and works offline.
- No third-party cloud database, browser extension permissions, analytics telemetry, or external account is required.
- When you invoke the AI Bilingual Translator & Deep Explainer, only the passage or sentence you submit and your chosen target language are sent to your selected Nimi Runtime text model.

## Limits and help

- Because Read Frog runs as a standalone Nimi web app rather than a browser extension, it reads articles you browse in the library or paste/import as text or Markdown instead of injecting scripts into third-party browser tabs or video subtitles.
- AI translations and grammar explanations are generated on demand by your configured Nimi model and can occasionally miss regional slang or literary subtlety—verify critical translations against authoritative dictionaries.
- Adapted from the GPL-3.0-licensed [Read Frog](https://github.com/mengxi-ream/read-frog) project by Mengxi and contributors. Report Nimi adaptation issues at [nimiplatform/read-frog](https://github.com/nimiplatform/read-frog/issues).
