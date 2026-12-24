> **Independent Nimi adaptation** of [mengxi-ream/read-frog](https://github.com/mengxi-ream/read-frog)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# Read Frog — Nimi App Adaptation

Local-first bilingual immersive reader and language-acquisition studio adapted for Nimi (`managed-web` + `web` carriers).

## Upstream Attribution & License

- **Upstream project**: [mengxi-ream/read-frog](https://github.com/mengxi-ream/read-frog)
- **Baseline commit**: `4fb46c0` (`v1.70.0`)
- **License**: GNU General Public License v3.0 or later (`LICENSE` preserved verbatim). Modified for standalone Nimi `managed-web` + `web` execution (2026).

## Key Features

- **Bilingual Immersive Reader**: Starter articles across English → 中文, Japanese → English, Spanish → English, and 中文 → English, plus plain-text and Markdown article import; switchable Inline Paragraph Pairing, Side-by-Side Split, and Original Only (with hover-reveal translation) modes; typography controls and click-to-inspect word/phrase saving.
- **Personal Vocabulary Bank & Spaced-Repetition Flashcards**: Filterable by language and mastery (`new`, `learning`, `mastered`), CSV and Anki TSV export, and interactive flip-card review with Again / Good / Easy scheduling persisted in `localStorage`.
- **On-Demand Nimi AI (`translator` slot)**: Bilingual paragraph translation with 4–6 contextual vocabulary extractions (1-click apply to Reader & Vocabulary Bank) and Grammar & Nuance Deep-Dive for highlighted sentences.
- **Cross-App Integration (`io.github.nimiplatform.read-frog.vocabulary.v1`)**: Exposes `vocabulary.list_terms` and `vocabulary.get_stats` via Nimi `integration.provide`.

## Development Commands

```bash
pnpm install
pnpm run sync
pnpm run dev:web          # http://127.0.0.1:4470
pnpm run typecheck
pnpm run test:app
pnpm run build
pnpm run build:web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```
