import type { MeasureText } from './layout-types';

// The same font the editor's CSS gives block words.
const FONT_FAMILY = 'sans-serif';

/** Measures words with a page canvas. Each width is kept, so the same words are measured once (08 §15). */
export function makePageTextMeasurer(): MeasureText {
  const canvas = document.createElement('canvas');
  // On the page, the canvas takes the page's language, which picks the font behind sans-serif (Japanese picks a wider one).
  canvas.width = 0;
  canvas.height = 0;
  canvas.style.position = 'absolute';
  document.body.append(canvas);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot measure text on a canvas');
  const widths = new Map<string, number>();
  return (text, fontSize) => {
    const key = `${document.documentElement.lang} ${fontSize} ${text}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    context.font = `${fontSize}px ${FONT_FAMILY}`;
    const width = context.measureText(text).width;
    widths.set(key, width);
    return width;
  };
}
