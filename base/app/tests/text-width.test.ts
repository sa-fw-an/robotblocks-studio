// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { makePageTextMeasurer } from '../src/index';

afterEach(() => {
  vi.restoreAllMocks();
});

// happy-dom has no canvas drawing, so the canvas gives a stand-in that counts what it measures.
function fakeCanvas(measured: string[]): void {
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
}

test('words are measured with the page canvas, each once', () => {
  const measured: string[] = [];
  fakeCanvas(measured);
  const measureText = makePageTextMeasurer();

  expect(measureText('repeat', 15)).toBe(42);
  expect(measureText('repeat', 15)).toBe(42);
  expect(measured).toEqual(['repeat']);
});
