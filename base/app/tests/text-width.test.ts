// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { makePageTextMeasurer } from '../src/index';

afterEach(() => {
  vi.restoreAllMocks();
});

// happy-dom has no canvas drawing, so the canvas gives a stand-in that counts what it measures.
function fakeCanvas(measured: string[]): { font: string } {
  const context = {
    font: '',
    measureText: (text: string) => {
      measured.push(text);
      return { width: text.length * 7 };
    },
  };
  // The stand-in only has the two parts the measurer uses.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  return context;
}

test('words are measured with the page canvas, once for each language, as its font may be wider', () => {
  const measured: string[] = [];
  fakeCanvas(measured);
  const measureText = makePageTextMeasurer();

  document.documentElement.lang = 'en';
  expect([measureText('repeat', 15), measureText('repeat', 15)]).toEqual([42, 42]);
  document.documentElement.lang = 'ja';
  measureText('repeat', 15);

  expect(measured).toEqual(['repeat', 'repeat']);
});

test('one measuring canvas is on the page, so it takes the page language, also after a rebuild', () => {
  fakeCanvas([]);
  makePageTextMeasurer();
  makePageTextMeasurer();

  expect(document.body.querySelectorAll('canvas')).toHaveLength(1);
});

test('words are measured in the font the blocks are drawn in', () => {
  const context = fakeCanvas([]);
  document.documentElement.style.setProperty('--rbs-block-font', "'Geeza Pro', sans-serif");

  makePageTextMeasurer()('repeat', 15);
  document.documentElement.style.removeProperty('--rbs-block-font');

  expect(context.font).toBe("15px 'Geeza Pro', sans-serif");
});
