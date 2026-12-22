import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PluginApi, ThreadId } from '@rbs/plugin-api';
import type { SoundScopeService, ThreadWave } from '../sound/services';
import { readLineColors } from './line-colors';
import type { LineColors } from './line-colors';
import type { BoxSize } from './use-box-size';
import { wavePoints } from './wave-points';

const LINE_WIDTH = 2;
// A wider line under the wave, so a pale or dark turtle colour shows in every theme.
const EDGE_WIDTH = 4;

/** The theme's colours a wave is drawn in. */
type ThemeColors = { background: string; edge: string; line: string };

// A canvas needs real colours, so it reads the theme's CSS variables at draw time, once for all waves.
function readColors(element: Element): ThemeColors {
  const style = getComputedStyle(element);
  return {
    background: style.getPropertyValue('--ui-bg'),
    edge: style.getPropertyValue('--ui-muted'),
    line: style.getPropertyValue('--ui-accent'),
  };
}

function drawWave(
  canvas: HTMLCanvasElement,
  wave: Float32Array,
  zoom: number,
  colors: ThemeColors,
): void {
  const context = canvas.getContext('2d');
  if (context === null) return;
  context.fillStyle = colors.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.beginPath();
  for (const { x, y } of wavePoints(wave, canvas, zoom)) context.lineTo(x, y);
  context.strokeStyle = colors.edge;
  context.lineWidth = EDGE_WIDTH;
  context.stroke();
  context.strokeStyle = colors.line;
  context.lineWidth = LINE_WIDTH;
  context.stroke();
}

// Each canvas says which thread it shows, as only the chosen turtles have one.
function drawWaves(
  box: HTMLDivElement,
  waves: readonly ThreadWave[],
  zoom: number,
  lineColors: LineColors,
): void {
  const colors = readColors(box);
  for (const canvas of box.querySelectorAll('canvas')) {
    const shown = waves.find(({ thread }) => String(thread) === canvas.dataset.thread);
    if (shown === undefined) continue;
    const line = lineColors.get(shown.thread) ?? colors.line;
    drawWave(canvas, shown.wave, zoom, { ...colors, line });
  }
}

function isSameThreads(first: readonly ThreadId[], second: readonly ThreadWave[]): boolean {
  return (
    first.length === second.length && second.every(({ thread }, index) => first[index] === thread)
  );
}

/** How to draw: the box holding one canvas per thread, its size, the zoom, whether the picture is paused, and the turtle picked. */
export type WaveView = {
  boxRef: RefObject<HTMLDivElement | null>;
  size: BoxSize;
  zoom: number;
  isPaused: boolean;
  // The one thread to show, or undefined for all.
  chosen: ThreadId | undefined;
};

/** Draws each thread's sound on every screen frame, one wave per turtle in its pen's colour, and gives the threads that have sounded.
 * Paused, it draws the last waves once, and again on each zoom, resize or pick. */
export function useWaveDrawing(api: PluginApi, view: WaveView): ThreadId[] {
  const { boxRef, size, zoom, isPaused, chosen } = view;
  const lastWaves = useRef<ThreadWave[]>([]);
  const lineColors = useRef<LineColors>(new Map());
  const [threads, setThreads] = useState<ThreadId[]>([]);
  useEffect(() => {
    const scope = api.services.get<SoundScopeService>('sound.scope');
    let frame = 0;
    const showFrame = () => {
      if (!isPaused) {
        lastWaves.current = scope.readWaves();
        lineColors.current = readLineColors(api, lineColors.current);
      }
      // A thread that starts sounding gets its own canvas on the next draw.
      if (!isSameThreads(threads, lastWaves.current)) {
        setThreads(lastWaves.current.map(({ thread }) => thread));
      }
      if (boxRef.current !== null) {
        drawWaves(boxRef.current, lastWaves.current, zoom, lineColors.current);
      }
      // Paused waves don't change, so only a new view draws them again.
      if (!isPaused) frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, boxRef, size, zoom, isPaused, chosen, threads]);
  return threads;
}
