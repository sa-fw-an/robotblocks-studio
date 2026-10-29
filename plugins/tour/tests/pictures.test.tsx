// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { BlockShape } from '../pictures/block-shape';
import { SlidePicture } from '../pictures/slide-picture';
import { SLIDES } from '../slides';

afterEach(() => {
  cleanup();
});

function drawBlock(shape?: 'start' | 'command' | 'holder'): string {
  const { container } = render(
    <svg>
      <BlockShape x={0} y={0} words="note" colorName="music.rhythm" shape={shape} />
    </svg>,
  );
  return container.querySelector('path')?.getAttribute('d') ?? '';
}

test('every slide has a picture, hidden from screen readers since the words say it all', () => {
  for (const slide of SLIDES) {
    const { container } = render(<SlidePicture name={slide.picture} find={(key) => key} />);
    expect(container.querySelector('svg[aria-hidden="true"] *'), slide.name).not.toBeNull();
    cleanup();
  }
});

test('a picture block with no shape given is a plain command, with no mouth', () => {
  expect(drawBlock()).toBe(drawBlock('command'));
  expect(drawBlock()).not.toBe(drawBlock('holder'));
});
