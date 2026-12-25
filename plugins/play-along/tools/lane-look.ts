import type { LaneLook } from './draw-lane';

/** Reads the colours and letters that CSS gives the canvas, since a canvas can't use CSS itself. */
export function readLaneLook(canvas: HTMLCanvasElement): LaneLook {
  const style = getComputedStyle(canvas);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    line: read('--ui-text'),
    words: read('--ui-muted'),
    note: read('--block-music-pitch-fill'),
    noteEdge: read('--block-music-pitch-stroke'),
    noteWords: read('--block-text'),
    played: read('--ui-accent'),
    playedWords: read('--ui-textOnColor'),
    font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
  };
}
