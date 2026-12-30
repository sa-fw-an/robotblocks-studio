import type { MeasureText } from './layout-types';

/** The font the editor's CSS gives block words. It depends on the page's language (font.css). */
export function readBlockFont(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--rbs-block-font').trim();
}

// One canvas serves every measurer, so each rebuild doesn't leave another canvas on the page.
let pageCanvas: HTMLCanvasElement | undefined;

function findPageCanvas(): HTMLCanvasElement {
  if (pageCanvas !== undefined) return pageCanvas;
  pageCanvas = document.createElement('canvas');
  // On the page, the canvas takes the page's language, which picks the font behind sans-serif (Japanese picks a wider one).
  pageCanvas.width = 0;
  pageCanvas.height = 0;
  pageCanvas.style.position = 'absolute';
  document.body.append(pageCanvas);
  return pageCanvas;
}

/** Measures words with the page canvas. Each width is kept, so the same words are measured once. */
export function makePageTextMeasurer(): MeasureText {
  const context = findPageCanvas().getContext('2d');
  if (context === null) throw new Error('This browser cannot measure text on a canvas');
  const widths = new Map<string, number>();
  return (text, fontSize) => {
    const key = `${document.documentElement.lang} ${fontSize} ${text}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    context.font = `${fontSize}px ${readBlockFont()}`;
    const width = context.measureText(text).width;
    widths.set(key, width);
    return width;
  };
}
