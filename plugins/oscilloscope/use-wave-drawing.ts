import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundScopeService } from '../sound/services';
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

/** Draws the sound going out on every screen frame. Paused, it keeps drawing the last wave, so zoom still works. */
export function useWaveDrawing(
  api: PluginApi,
  zoom: number,
  isPaused: boolean,
): RefObject<HTMLCanvasElement | null> {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastWave = useRef<Float32Array>(new Float32Array());
  useEffect(() => {
    const scope = api.services.get<SoundScopeService>('sound.scope');
    let frame = 0;
    const showFrame = () => {
      if (!isPaused) lastWave.current = scope.readWave();
      if (canvasRef.current !== null) drawWave(canvasRef.current, lastWave.current, zoom);
      frame = requestAnimationFrame(showFrame);
    };
    frame = requestAnimationFrame(showFrame);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [api, zoom, isPaused]);
  return canvasRef;
}
