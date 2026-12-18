import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi, ThreadId } from '@rbs/plugin-api';
import type { SoundScopeService, ThreadWave } from '../sound/services';
import type { BoxSize } from './use-box-size';
import { wavePoints } from './wave-points';

const LINE_WIDTH = 2;

/** The theme's colours a wave is drawn in. */
type WaveColors = { background: string; line: string };

// A canvas needs real colours, so it reads the theme's CSS variables at draw time, once for all waves.
function readColors(element: Element): WaveColors {
  const style = getComputedStyle(element);
  return {
    background: style.getPropertyValue('--ui-bg'),
    line: style.getPropertyValue('--ui-accent'),
  };
}

function drawWave(
  canvas: HTMLCanvasElement,
  wave: Float32Array,
  zoom: number,
  colors: WaveColors,
): void {
  const context = canvas.getContext('2d');
  if (context === null) return;
  context.fillStyle = colors.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = colors.line;
  context.lineWidth = LINE_WIDTH;
  context.beginPath();
  for (const { x, y } of wavePoints(wave, canvas, zoom)) context.lineTo(x, y);
  context.stroke();
}

function drawWaves(box: HTMLDivElement, waves: readonly ThreadWave[], zoom: number): void {
  const colors = readColors(box);
  const canvases = box.querySelectorAll('canvas');
  waves.forEach(({ wave }, index) => {
    const canvas = canvases[index];
    if (canvas !== undefined) drawWave(canvas, wave, zoom, colors);
  });
}

function isSameThreads(first: readonly ThreadId[], second: readonly ThreadWave[]): boolean {
  return (
    first.length === second.length && second.every(({ thread }, index) => first[index] === thread)
  );
}

/** How to draw: the box holding one canvas per thread, its size, the zoom, and whether the picture is paused. */
export type WaveView = {
  boxRef: RefObject<HTMLDivElement | null>;
  size: BoxSize;
  zoom: number;
  isPaused: boolean;
};

/** Draws each thread's sound on every screen frame, one wave per turtle, and gives the threads that have sounded.
 * Paused, it draws the last waves once, and again on each zoom or resize. */
export function useWaveDrawing(api: PluginApi, view: WaveView): ThreadId[] {
  const { boxRef, size, zoom, isPaused } = view;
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
      if (boxRef.current !== null) drawWaves(boxRef.current, lastWaves.current, zoom);
      // Paused waves don't change, so only a new zoom draws them again.
      if (!isPaused) frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, boxRef, size, zoom, isPaused, threads]);
  return threads;
}
