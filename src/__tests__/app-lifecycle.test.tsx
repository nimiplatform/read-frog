import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { setRequireRuntimeOverride } from '../nimi/runtime';
import { WORKSPACE_STORAGE_KEY } from '../reader/storage';

describe('Read Frog Nimi App — Reader, Vocabulary, AI Drawer & Transient Disconnect Retention', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setRequireRuntimeOverride(null);
    document.querySelectorAll('nimi-shell').forEach((el) => el.remove());
  });

  afterEach(() => {
    cleanup();
    setRequireRuntimeOverride(null);
    document.querySelectorAll('nimi-shell').forEach((el) => el.remove());
  });

  it('renders cleanly without any login wall and mounts <nimi-model-pill> ONLY inside the AI drawer', () => {
    render(<App />);

    expect(screen.getByTestId('readfrog-nav-reader')).toBeInTheDocument();
    expect(screen.getByTestId('readfrog-nav-vocab')).toBeInTheDocument();
    expect(screen.getByTestId('readfrog-nav-review')).toBeInTheDocument();
    expect(screen.getByTestId('readfrog-vocab-count')).toHaveTextContent('8');
    expect(screen.getByTestId('readfrog-mode-inline')).toBeInTheDocument();
    expect(screen.getByTestId('readfrog-mode-split')).toBeInTheDocument();

    // <nimi-model-pill> MUST NOT exist in DOM until the AI Translator drawer is opened!
    expect(document.querySelector('nimi-model-pill')).toBeNull();
    expect(screen.queryByTestId('readfrog-ai-drawer')).toBeNull();

    // Open AI Translator drawer on demand
    fireEvent.click(screen.getByTestId('readfrog-open-ai-btn'));
    const drawer = screen.getByTestId('readfrog-ai-drawer');
    expect(drawer).toBeInTheDocument();

    const pill = drawer.querySelector('nimi-model-pill');
    expect(pill).not.toBeNull();
    expect(pill?.getAttribute('slot-id')).toBe('translator');
  });

  it('switches bilingual modes, saves clicked word to Vocabulary Bank, and retains data on transient disconnect', async () => {
    // Attach sibling <nimi-shell> before rendering App so passive observer binds to it
    const shell = document.createElement('nimi-shell');
    shell.setAttribute('app-id', 'io.github.nimiplatform.read-frog');
    document.body.appendChild(shell);

    render(<App />);

    // Switch from Inline to Side-by-Side Split mode
    fireEvent.click(screen.getByTestId('readfrog-mode-split'));
    expect(screen.getByTestId('readfrog-article-sheet')).toHaveAttribute(
      'data-bilingual-mode',
      'split',
    );
    expect(screen.getByTestId('readfrog-split-row-0')).toBeInTheDocument();

    // Switch back to Inline mode
    fireEvent.click(screen.getByTestId('readfrog-mode-inline'));
    expect(screen.getByTestId('readfrog-article-sheet')).toHaveAttribute(
      'data-bilingual-mode',
      'inline',
    );

    // Click an unsaved word ("friction") in paragraph 3 to inspect & save to Vocabulary Bank
    const frictionToken = document.querySelector('[data-word="friction"]') as HTMLElement;
    expect(frictionToken).not.toBeNull();
    fireEvent.click(frictionToken);

    expect(screen.getByTestId('readfrog-word-inspector')).toBeInTheDocument();
    expect(screen.getByTestId('readfrog-word-translation-input')).toHaveValue('阻力；摩擦');
    fireEvent.click(screen.getByTestId('readfrog-save-word-btn'));

    expect(screen.getByTestId('readfrog-vocab-count')).toHaveTextContent('9');

    // Simulate transient Nimi PC disconnect (`retained: true`, `scope: null`)
    shell.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: {
          scope: null,
          retained: true,
          reason: 'transient-disconnect',
        },
      }),
    );

    // Local articles, bilingual mode, and newly saved vocabulary MUST stay completely intact!
    await waitFor(() => {
      expect(screen.getByTestId('readfrog-vocab-count')).toHaveTextContent('9');
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: 'The Quiet Art of Deep Reading in an Age of Skimming',
        }),
      ).toBeInTheDocument();
    });

    // Navigate to Vocabulary & Review views and verify saved term & flashcard session work
    fireEvent.click(screen.getByTestId('readfrog-nav-vocab'));
    expect(screen.getByText('friction')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('readfrog-nav-review'));
    expect(screen.getByTestId('readfrog-flashcard')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('readfrog-flip-card-btn'));
    fireEvent.click(screen.getByTestId('readfrog-rate-good'));
    expect(screen.getByTestId('readfrog-streak-days')).toHaveTextContent('1d');
  });

  it('loads sample passage, streams AI bilingual translation & vocab, and applies in 1 click', async () => {
    setRequireRuntimeOverride(async () => ({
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
                    type: 'delta',
                    text: JSON.stringify({
                      title: 'Stories That Keep Curiosity Alive',
                      sourceLang: 'en',
                      targetLang: 'zh',
                      paragraphs: [
                        {
                          original:
                            'Learning a language through real stories keeps curiosity alive.',
                          translation: '通过真实的故事学习语言，能让好奇心长久保持鲜活。',
                        },
                      ],
                      vocabulary: [
                        {
                          word: 'in a vacuum',
                          translation: '孤立地；脱离语境地',
                          partOfSpeech: 'idiom',
                          contextSentence:
                            'Instead of memorizing isolated flashcards in a vacuum, every idiom arrives wrapped in context.',
                        },
                        {
                          word: 'nuanced',
                          reading: '/ˈnuː.ɑːnst/',
                          translation: '细腻传神的；富有层次感的',
                          partOfSpeech: 'adjective',
                          contextSentence:
                            'Compare the original sentence with a nuanced translation.',
                        },
                      ],
                      culturalNote: 'Warm reflective prose ideal for bilingual immersion.',
                    }),
                  };
                  yield { type: 'completed' };
                },
              }),
            },
          },
        },
      } as never,
    }));

    render(<App />);

    fireEvent.click(screen.getByTestId('readfrog-open-ai-btn'));
    fireEvent.click(screen.getByTestId('readfrog-ai-sample-btn'));
    expect((screen.getByTestId('readfrog-ai-input') as HTMLTextAreaElement).value).toContain(
      'Learning a language through real stories',
    );

    fireEvent.click(screen.getByTestId('readfrog-ai-translate-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('readfrog-ai-output')).toHaveTextContent(
        'Stories That Keep Curiosity Alive',
      );
      expect(screen.getByTestId('readfrog-ai-output')).toHaveTextContent('in a vacuum');
    });

    // 1-click Apply Translations & Save Key Vocab
    fireEvent.click(screen.getByTestId('readfrog-ai-apply-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('readfrog-vocab-count')).toHaveTextContent('10');
    });

    const stored = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    expect(stored).toContain('Stories That Keep Curiosity Alive');
    expect(stored).toContain('in a vacuum');
    expect(stored).toContain('nuanced');
  });

  it('displays readfrog-ai-error cleanly when AI streaming fails', async () => {
    setRequireRuntimeOverride(async () => ({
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
                    reasonCode: 'PROVIDER_TIMEOUT',
                    actionHint: 'Retry shortly',
                  };
                },
              }),
            },
          },
        },
      } as never,
    }));

    render(<App />);

    fireEvent.click(screen.getByTestId('readfrog-open-ai-btn'));
    fireEvent.click(screen.getByTestId('readfrog-ai-translate-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('readfrog-ai-error')).toHaveTextContent('PROVIDER_TIMEOUT');
    });
  });
});
