import { expect, test } from 'vitest';
import type { CodeGrid } from '../code-grid';
import { CODE_SIZES } from '../code-sizes';
import { makeQrCode } from '../make-qr-code';

async function hashOf(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function rowsOf(grid: CodeGrid | undefined): string[] {
  if (grid === undefined) return [];
  const squares = grid.dark.map((dark) => (dark ? '#' : '.')).join('');
  return squares.match(new RegExp(`.{${grid.side}}`, 'g')) ?? [];
}

// Phones read this one: it was checked with the code readers of macOS and Chrome.
test('a short link gives the code that readers were checked with', () => {
  expect(rowsOf(makeQrCode('https://a.b/?a'))).toEqual([
    '#######..###..#######',
    '#.....#...#...#.....#',
    '#.###.#.##.#..#.###.#',
    '#.###.#.#####.#.###.#',
    '#.###.#.##..#.#.###.#',
    '#.....#.##..#.#.....#',
    '#######.#.#.#.#######',
    '........#.###........',
    '#.#####...#.#.#####..',
    '#...#..####..########',
    '.#....####.#####..##.',
    '.#.#.#.##..#.#..###..',
    '..#.###....#..#.##..#',
    '........##.#...####.#',
    '#######...#.##.#..##.',
    '#.....#.##.#...####.#',
    '#.###.#.#..#..####.##',
    '#.###.#.###..##.#.#..',
    '#.###.#.##..#.##..#..',
    '#.....#..#...#..###..',
    '#######.#...#.##.#.#.',
  ]);
});

// The same readers read a code of each size, filled to its last byte. A change to this number needs that check again.
test('every size gives the code that readers were checked with', async () => {
  let all = '';
  for (const { number, dataBytes } of CODE_SIZES) {
    const most = dataBytes - (number < 10 ? 2 : 3);
    const link = `https://x.y/${'aZ9-_?='.repeat(400)}`.slice(0, most);
    const rows = rowsOf(makeQrCode(link));
    expect(rows.length).toBe(17 + number * 4);
    all += rows.join('');
  }

  expect(await hashOf(all)).toBe(
    'ffd346bdca53b2d876330f44ccf493f649324e552513fa89ba9a569d38e0b0c7',
  );
});

test('a link one byte too long for a size takes the next one', () => {
  expect(makeQrCode('a'.repeat(14))?.side).toBe(21);
  expect(makeQrCode('a'.repeat(15))?.side).toBe(25);
});

test('letters that take several bytes count as that many', () => {
  expect(makeQrCode('こ'.repeat(4))?.side).toBe(21);
  expect(makeQrCode('こ'.repeat(5))?.side).toBe(25);
});

test('a text too long for the biggest code gives none', () => {
  expect(makeQrCode('a'.repeat(2331))?.side).toBe(177);
  expect(makeQrCode('a'.repeat(2332))).toBeUndefined();
});
