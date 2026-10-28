import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi, ThreadId } from '@rbs/plugin-api';
import type { SoundScopeService, ThreadWave } from '../sound/services';
import { wavePoints } from './wave-points';

const LINE_WIDTH = 2;

// A canvas needs real colours, so it reads the theme's CSS variables at draw time (09 §8).
function themeColor(canvas: HTMLCanvasElement, variable: string): string {
  return getComputedStyle(canvas).getPropertyValue(variable);
}

function drawWave(canvas: HTMLCanvasElement, wave: Float32Array, zoom: number): void {
  const context = canvas.getContext('2d');
  if (context === null) return;
  context.fillStyle = themeColor(canvas, '--ui-bg');
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = themeColor(canvas, '--ui-accent');
  context.lineWidth = LINE_WIDTH;
  context.beginPath();
  for (const { x, y } of wavePoints(wave, canvas, zoom)) context.lineTo(x, y);
  context.stroke();
}

function isSameThreads(first: readonly ThreadId[], second: readonly ThreadWave[]): boolean {
  return (
    first.length === second.length && second.every(({ thread }, index) => first[index] === thread)
  );
}

/** What the view draws: the threads that have sounded, and the box holding one canvas for each, in that order. */
export type WaveDrawing = { threads: ThreadId[]; boxRef: RefObject<HTMLDivElement | null> };

/** Draws each thread's sound on every screen frame, as v3 draws one wave per turtle. Paused, it keeps drawing the last waves, so zoom still works. */
export function useWaveDrawing(api: PluginApi, zoom: number, isPaused: boolean): WaveDrawing {
  const boxRef = useRef<HTMLDivElement>(null);
  const lastWaves = useRef<ThreadWave[]>([]);
  const [threads, setThreads] = useState<ThreadId[]>([]);
  useEffect(() => {
    const scope = api.services.get<SoundScopeService>('sound.scope');
    let frame = 0;
    const showFrame = () => {
      if (!isPaused) lastWaves.current = scope.readWaves();
      // A thread that starts sounding gets its own canvas on the next draw.
      if (!isSameThreads(threads, lastWaves.current)) {
        setThreads(lastWaves.current.map(({ thread }) => thread));
      }
      const canvases = boxRef.current?.querySelectorAll('canvas') ?? [];
      lastWaves.current.forEach(({ wave }, index) => {
        const canvas = canvases[index];
        if (canvas !== undefined) drawWave(canvas, wave, zoom);
      });
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, zoom, isPaused, threads]);
  return { threads, boxRef };
}
