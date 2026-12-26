import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicMixerService } from '../music/services';
import type { SoundScopeService } from '../sound/services';
import { levelsByStack, nextLevel } from './level';

const MILLISECONDS_PER_SECOND = 1000;
const RUN_STARTS = ['run.started', 'run.resumed'];

function isMotionReduced(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// With reduced motion a bar doesn't move: it is full while its stack sounds, and empty after.
function drawBar(bar: HTMLElement, level: number, isStill: boolean): void {
  const drawn = isStill && level > 0 ? 1 : level;
  bar.style.setProperty('--mixer-level', drawn.toFixed(3));
}

/** Draws each stack's level on its bar inside `boxRef`, an element with `data-level-of`, while the program plays.
 * It draws outside React, so forty stacks stay light, and stops once nothing plays and every bar is empty. */
export function useLevels(api: PluginApi, boxRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const scope = api.services.get<SoundScopeService>('sound.scope');
    const mixer = api.services.get<MusicMixerService>('music.mixer');
    const shown = new Map<BlockId, number>();
    let frame: number | undefined;
    let lastTime = 0;
    const drawBars = (seconds: number): void => {
      const box = boxRef.current;
      // A window in the tray stays on the page, so it is not worth reading the sound for it.
      if (box === null || box.closest('[hidden]') !== null) return;
      const heard = levelsByStack(scope.readWaves(), (thread) => mixer.stackOf(thread));
      const isStill = isMotionReduced();
      for (const bar of box.querySelectorAll<HTMLElement>('[data-level-of]')) {
        const stack = bar.dataset.levelOf ?? '';
        const level = nextLevel(shown.get(stack) ?? 0, heard.get(stack) ?? 0, seconds);
        shown.set(stack, level);
        drawBar(bar, level, isStill);
      }
    };
    const showFrame = (time: number): void => {
      drawBars((time - lastTime) / MILLISECONDS_PER_SECOND);
      lastTime = time;
      const isFalling = [...shown.values()].some((level) => level > 0);
      const isNeeded = api.engine.status() === 'running' || isFalling;
      frame = isNeeded ? requestAnimationFrame(showFrame) : undefined;
    };
    const start = (): void => {
      frame ??= requestAnimationFrame(showFrame);
    };
    start();
    const stops = RUN_STARTS.map((message) => api.messages.on(message, start));
    return () => {
      for (const stop of stops) stop();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [api, boxRef]);
}
