// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { BlockShape } from '../pictures/block-shape';
import { SlidePicture } from '../pictures/slide-picture';
import type { PictureName } from '../pictures/slide-picture';
import type { StageLook } from '../pictures/stage-pictures';
import { SLIDES } from '../slides';

afterEach(() => {
  cleanup();
});

const NO_LOOK: StageLook = { turtlePicture: undefined, background: undefined };

function showPicture(name: PictureName, look = NO_LOOK): HTMLElement {
  const { container } = render(<SlidePicture name={name} parts={{ find: (key) => key, look }} />);
  return container;
}

function drawBlock(shape?: 'start' | 'command' | 'holder', words = 'forward'): string {
  const { container } = render(
    <svg>
      <BlockShape x={0} y={0} words={words} colorName="turtle.graphics" shape={shape} />
    </svg>,
  );
  return container.querySelector('path')?.getAttribute('d') ?? '';
}

test('every slide has a picture, hidden from screen readers and inert, since the words say it all', () => {
  for (const slide of SLIDES) {
    const art = showPicture(slide.picture).querySelector('.tour-picture-art');
    expect(art?.getAttribute('aria-hidden'), slide.name).toBe('true');
    expect(art?.hasAttribute('inert'), slide.name).toBe(true);
    expect(art?.children.length, slide.name).toBeGreaterThan(0);
    cleanup();
  }
});

test("the pictures' styles use only the theme's colours", () => {
  const colorValue = /#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(|\b(white|black)\b/i;
  for (const file of [
    '../tour-slides.css',
    '../pictures/tour-pictures.css',
    '../pictures/tour-window-pictures.css',
  ]) {
    const css = readFileSync(new URL(file, import.meta.url), 'utf8');
    expect(css.replaceAll('white-space', ''), file).not.toMatch(colorValue);
  }
});

test('a block is drawn wide enough for Japanese words, whose letters are wider', () => {
  const lineEnd = (words: string) =>
    Math.max(...(drawBlock('command', words).match(/\d+(\.\d+)?/g) ?? []).map(Number));

  expect(lineEnd('くりかえし'.repeat(4))).toBeGreaterThan(lineEnd('abcde'.repeat(4)) * 1.5);
});
