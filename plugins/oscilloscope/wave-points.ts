/** A point of the wave's line, in canvas pixels. */
export type WavePoint = { x: number; y: number };

// v3 zooms by a third each press, and never out past the whole wave (oscilloscope.js).
const ZOOM_STEP = 4 / 3;
export const DEFAULT_ZOOM = 8;

export function zoomIn(zoom: number): number {
  return zoom * ZOOM_STEP;
}

export function zoomOut(zoom: number): number {
  return Math.max(1, zoom / ZOOM_STEP);
}

/** The line of the wave's first samples that fit: `zoom` times wider than the whole wave would be, as v3 draws it. */
export function wavePoints(
  wave: Float32Array,
  size: { width: number; height: number },
  zoom: number,
): WavePoint[] {
  const step = (size.width * zoom) / wave.length;
  const shown = Math.min(wave.length, Math.ceil(size.width / step) + 1);
  const points: WavePoint[] = [];
  for (let index = 0; index < shown; index++) {
    const sample = wave[index] ?? 0;
    points.push({ x: index * step, y: (size.height / 2) * (1 - sample) });
  }
  return points;
}
