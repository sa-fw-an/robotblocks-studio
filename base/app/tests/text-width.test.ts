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

test('words are measured with the page canvas, each once', () => {
  const measured: string[] = [];
  fakeCanvas(measured);
  const measureText = makePageTextMeasurer();

  expect(measureText('repeat', 15)).toBe(42);
  expect(measureText('repeat', 15)).toBe(42);
  expect(measured).toEqual(['repeat']);
});

test('the same words are measured again in another language, whose font may be wider', () => {
  const measured: string[] = [];
  fakeCanvas(measured);
  const measureText = makePageTextMeasurer();

  document.documentElement.lang = 'en';
  measureText('repeat', 15);
  document.documentElement.lang = 'ja';
  measureText('repeat', 15);

  expect(measured).toEqual(['repeat', 'repeat']);
});

test('the measuring canvas is on the page, so it takes the page language', () => {
  fakeCanvas([]);
  makePageTextMeasurer();

  expect(document.body.querySelector('canvas')).not.toBeNull();
});

test('a rebuild makes a new measurer but no new canvas: the page keeps one', () => {
  fakeCanvas([]);
  makePageTextMeasurer();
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
