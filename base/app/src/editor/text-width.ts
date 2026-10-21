import type { MeasureText } from './layout-types';

// The same font the editor's CSS gives block words.
const FONT_FAMILY = 'sans-serif';

/** Measures words with a page canvas. Each width is kept, so the same words are measured once (08 §15). */
export function makePageTextMeasurer(): MeasureText {
  const context = document.createElement('canvas').getContext('2d');
  if (context === null) throw new Error('This browser cannot measure text on a canvas');
  const widths = new Map<string, number>();
  return (text, fontSize) => {
    const key = `${fontSize} ${text}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    context.font = `${fontSize}px ${FONT_FAMILY}`;
    const width = context.measureText(text).width;
    widths.set(key, width);
    return width;
  };
}
