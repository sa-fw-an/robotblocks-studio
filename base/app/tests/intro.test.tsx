// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { makeApiStandIns } from '@rbs/kernel';
import type { IntroProps, PieceDefinition } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { BASE_ENGLISH, Intro, makeFindText } from '../src/index';

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  document.head.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const WORDS = { ...BASE_ENGLISH, sea: { chapter: 'Chapter 1' } };
const findText = makeFindText(WORDS, WORDS);

type FilmControls = { end: () => void; fail: () => void; isStill: boolean; isGone: boolean };

// A stand-in intro that shows Skip, and hands its controls to the test.
function makeFilm(): { piece: PieceDefinition; controls: FilmControls } {
  const controls: FilmControls = { end: () => {}, fail: () => {}, isStill: false, isGone: false };
  function Film({ isStill, skipButton, end, fail }: IntroProps) {
    Object.assign(controls, { end, fail, isStill, isGone: false });
    useEffect(
      () => () => {
        controls.isGone = true;
      },
      [],
    );
    return <div data-testid="film">{skipButton}</div>;
  }
  const piece = {
    name: 'film',
    space: 'intro',
    order: 0,
    label: 'sea.title',
    intro: { view: Film, chapterLine: 'sea.chapter' },
  } satisfies PieceDefinition;
  return { piece, controls };
}

function showIntro(pieces: [string, PieceDefinition][] = []) {
  const counts = { handedOver: 0, finished: 0 };
  render(
    <Intro
      registry={{ pieces: new Map(pieces) }}
      parts={{ kernel: { apiFor: () => makeApiStandIns() }, findText }}
      handOver={() => (counts.handedOver += 1)}
      finish={() => (counts.finished += 1)}
    />,
  );
  return { counts, intro: screen.getByRole('dialog', { name: 'RobotBlocks Studio' }) };
}

function showFilm() {
  const { piece, controls } = makeFilm();
  return { ...showIntro([['sea.film', piece]]), controls };
}

test('with no intro piece the still title shows, and takes focus to hear keys', () => {
  const { intro } = showIntro();

  expect(screen.getByText('Snap. Play. Make.')).toBeTruthy();
  expect(document.activeElement).toBe(intro);
});

test("the still intro shows the page's own icon", () => {
  const link = document.createElement('link');
  link.rel = 'icon';
  link.href = 'http://localhost/app-icon.svg';
  document.head.append(link);

  const { intro } = showIntro();

  expect(intro.querySelector('img')?.getAttribute('src')).toBe('http://localhost/app-icon.svg');
});

test('Skip fades the still intro out, then hands over and finishes it once', () => {
  const { intro, counts } = showIntro();

  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(intro.dataset.leaving).toBe('true');
  expect(counts.finished).toBe(0);
  vi.runAllTimers();

  expect(counts).toEqual({ handedOver: 1, finished: 1 });
});

test('any key finishes the still intro, and Escape too', () => {
  const { intro, counts } = showIntro();

  fireEvent.keyDown(intro, { key: 'Escape' });
  fireEvent.keyDown(intro, { key: 'a' });
  vi.runAllTimers();

  expect(counts.finished).toBe(1);
});

test('Tab only moves focus to Skip; it does not finish the intro', () => {
  const { intro, counts } = showIntro();

  fireEvent.keyDown(intro, { key: 'Tab' });
  vi.runAllTimers();

  expect(counts.finished).toBe(0);
});

test('with reduced motion the still intro leaves after a short fade', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
  const { intro, counts } = showIntro();

  fireEvent.click(intro);
  vi.advanceTimersByTime(150);

  expect(counts.finished).toBe(1);
});

test("a plugin's intro plays in place of the still title, with the base's Skip button", () => {
  showFilm();

  expect(screen.getByTestId('film')).toBeTruthy();
  expect(screen.queryByText('Snap. Play. Make.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Skip' })).toBeTruthy();
});

test('Skip fades the film to black, hands over, frees the film, then fades up', () => {
  const { intro, counts, controls } = showFilm();

  fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(intro.dataset.chapter).toBe('short');
  act(() => {
    vi.advanceTimersByTime(349);
  });
  expect(counts.handedOver).toBe(0);
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect(counts.handedOver).toBe(1);
  expect(controls.isGone).toBe(true);
  expect(screen.queryByText('Chapter 1')).toBeNull();
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(counts.finished).toBe(1);
});

test('at its end the film fades to black with the chapter line, then hands over and fades up', () => {
  const { intro, counts, controls } = showFilm();

  act(() => {
    controls.end();
  });
  expect(intro.dataset.chapter).toBe('full');
  expect(screen.getByText('Chapter 1')).toBeTruthy();
  act(() => {
    vi.advanceTimersByTime(1400);
  });
  expect(counts.handedOver).toBe(1);
  act(() => {
    vi.advanceTimersByTime(1399);
  });
  expect(counts.finished).toBe(0);
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect(counts.finished).toBe(1);
});

test('any key skips the film, but Tab does not', () => {
  const { intro } = showFilm();

  fireEvent.keyDown(intro, { key: 'Tab' });
  expect(intro.dataset.chapter).toBeUndefined();
  fireEvent.keyDown(intro, { key: 'Escape' });

  expect(intro.dataset.chapter).toBe('short');
});

test('a film that cannot play gives way to the still title', () => {
  const { controls } = showFilm();

  act(() => {
    controls.fail();
  });

  expect(screen.queryByTestId('film')).toBeNull();
  expect(screen.getByText('Snap. Play. Make.')).toBeTruthy();
});

test('with reduced motion the film is asked for a still frame and leaves with a short plain fade', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
  const { intro, counts, controls } = showFilm();

  expect(controls.isStill).toBe(true);
  act(() => {
    controls.end();
  });
  expect(intro.dataset.chapter).toBe('plain');
  act(() => {
    vi.advanceTimersByTime(200);
  });

  expect(counts).toEqual({ handedOver: 1, finished: 1 });
});

test('a film whose own button takes focus as it shows keeps that focus', () => {
  function FilmWithButton() {
    const button = useRef<HTMLButtonElement>(null);
    useEffect(() => {
      button.current?.focus();
    }, []);
    return <button ref={button} data-testid="film-button" />;
  }
  const piece = {
    name: 'film',
    space: 'intro',
    order: 0,
    label: 'sea.title',
    intro: { view: FilmWithButton, chapterLine: 'sea.chapter' },
  } satisfies PieceDefinition;

  showIntro([['sea.film', piece]]);

  expect(document.activeElement).toBe(screen.getByTestId('film-button'));
});
