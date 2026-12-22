import type { MeasureText } from './layout-types';

// One canvas serves every measurer, so each rebuild doesn't leave another canvas on the page.
let pageCanvas: HTMLCanvasElement | undefined;

function findPageCanvas(): HTMLCanvasElement {
  if (pageCanvas !== undefined) return pageCanvas;
  pageCanvas = document.createElement('canvas');
  // On the page, the canvas takes the window's font, which block words use too, and the page's language, which
  // picks the font for letters that one lacks (Japanese picks a wider one).
  pageCanvas.style.fontFamily = 'var(--rbs-font)';
  pageCanvas.width = 0;
  pageCanvas.height = 0;
  pageCanvas.style.position = 'absolute';
  document.body.append(pageCanvas);
  return pageCanvas;
}

function readFontFamily(): string {
  return getComputedStyle(findPageCanvas()).fontFamily;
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
    context.font = `${fontSize}px ${readFontFamily()}`;
    const width = context.measureText(text).width;
    widths.set(key, width);
    return width;
  };
}
