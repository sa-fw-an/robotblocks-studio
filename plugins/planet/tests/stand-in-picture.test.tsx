// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { StandInBlocks } from '../tools/stand-in-picture';

afterEach(cleanup);

const IDS = Array.from({ length: 50 }, (_each, index) => `rain-song-${index}`);

function draw(id: string): string {
  return render(<StandInBlocks id={id} />).container.innerHTML;
}

test('one id always gives the same stand-in, and fifty ids give at least 45 different ones', () => {
  expect(draw('rain-song')).toBe(draw('rain-song'));
  expect(new Set(IDS.map(draw)).size).toBeGreaterThanOrEqual(45);
});

test('two blocks that touch never have the same color', () => {
  for (const id of IDS) {
    const { container } = render(<StandInBlocks id={id} />);
    const colors = [...container.querySelectorAll('path')].map((path) => path.getAttribute('fill'));
    expect(colors).toHaveLength(4);
    for (const [place, color] of colors.entries()) expect(color).not.toBe(colors[place + 1]);
  }
});
