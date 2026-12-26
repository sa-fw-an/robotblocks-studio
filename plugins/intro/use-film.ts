import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import type { Film, FilmWords, LetPageAnswer } from './film/start-film';
import { isDrawnByProcessor } from './graphics-card';

// If the 3D world has not started by then, the intro gives up and the still title shows instead.
const LOAD_LIMIT_MS = 15000;

/** Where the film is: when it started on the page clock, and whether the 3D title failed to load. */
export type FilmState = { startedAt: number | undefined; hasFlatTitle: boolean };

// The 3D code and its library load only now, when the intro plays, never with the app.
async function loadAndStart(
  host: HTMLElement,
  words: FilmWords,
  isStill: boolean,
  letPageAnswer: LetPageAnswer,
): Promise<Film> {
  const { startFilm } = await import('./film/start-film');
  // The words painted on the 3D blocks use the page's font, so wait for it.
  await document.fonts.ready;
  return startFilm(host, words, isStill, letPageAnswer);
}

// A pause lets a press on the page be answered. After the view has gone it throws, so the film is not built for nobody.
function pauseUntilGone(isGone: () => boolean): LetPageAnswer {
  return async () => {
    await new Promise((resolve) => window.setTimeout(resolve));
    if (isGone()) throw new Error('The intro was left before its film was ready');
  };
}

/** Plays the 3D film in `host` while the view is shown, and frees it when the view goes. Calls `fail` if the
    browser has no 3D, the computer has no graphics card, a file does not load, or it takes too long. */
export function useFilm(
  host: RefObject<HTMLDivElement | null>,
  words: FilmWords,
  isStill: boolean,
  fail: () => void,
): FilmState {
  const [state, setState] = useState<FilmState>({ startedAt: undefined, hasFlatTitle: false });
  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    if (isDrawnByProcessor()) {
      fail();
      return;
    }
    let film: Film | undefined;
    let isGone = false;
    const giveUp = () => {
      if (!isGone && film === undefined) fail();
    };
    const limit = window.setTimeout(giveUp, LOAD_LIMIT_MS);
    const letPageAnswer = pauseUntilGone(() => isGone);
    loadAndStart(element, words, isStill, letPageAnswer).then((started) => {
      if (isGone) {
        started.stop();
        return;
      }
      film = started;
      setState({ startedAt: performance.now(), hasFlatTitle: false });
      // If the 3D letters cannot load, the page's own coloured title shows in their place.
      started.titleReady.catch(() => {
        setState((now) => ({ ...now, hasFlatTitle: true }));
      });
    }, giveUp);
    return () => {
      isGone = true;
      window.clearTimeout(limit);
      film?.stop();
    };
    // The film starts once, when the view first shows, and plays to its end whatever changes around it.
  }, []);
  return state;
}
