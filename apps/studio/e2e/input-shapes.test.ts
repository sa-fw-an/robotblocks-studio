import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { openFile } from './open-project-page';

const INPUT_SHAPES = new URL('../tests/projects/input-shapes.json', import.meta.url);

// Block sizes in whole px.
const PLUG_WIDTH = 12;
const ROW_HEIGHT = 32;
const TOLERANCE_PX = 0.5;

type Box = { left: number; top: number; right: number; bottom: number };

/** One drawn block: its box, its outline's width, and the boxes of its value boxes, words and outline edges. */
type DrawnBlock = Box & {
  scale: number;
  bodyWidth: number;
  valueBoxes: (Box & { hasOutline: boolean })[];
  words: Box[];
  edges: number[];
};

function readBlocks(page: Page): Promise<Record<string, DrawnBlock>> {
  return page.evaluate(() => {
    const boxOf = (element: Element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const blocks: Record<string, DrawnBlock> = {};
    for (const element of document.querySelectorAll<HTMLElement>('[data-block]')) {
      const svg = element.querySelector<SVGSVGElement>(':scope > svg.rbs-outline');
      if (svg === null) continue;
      const path = svg.querySelector('path')?.getAttribute('d') ?? '';
      const bodyWidth = svg.width.baseVal.value;
      blocks[element.dataset.block ?? ''] = {
        ...boxOf(element),
        scale: svg.getBoundingClientRect().width / bodyWidth,
        bodyWidth,
        valueBoxes: [...element.querySelectorAll(':scope > .rbs-value-box')].map((value) => ({
          ...boxOf(value),
          hasOutline: value.querySelector('svg') !== null,
        })),
        words: [...element.querySelectorAll(':scope > .rbs-block-label, :scope > .rbs-slot-name')]
          .filter((word) => word.getBoundingClientRect().width > 0)
          .map(boxOf),
        edges: [...path.matchAll(/[HV] (-?[\d.]+)/g)].map((match) => Number(match[1])),
      };
    }
    return blocks;
  });
}

async function openShapes(page: Page): Promise<Record<string, DrawnBlock>> {
  await openApp(page);
  await openFile(page, {
    name: 'input-shapes.json',
    mimeType: 'application/json',
    buffer: await readFile(INPUT_SHAPES),
  });
  await expect(page.getByText('Input shapes')).toBeVisible();
  return readBlocks(page);
}

function find(blocks: Record<string, DrawnBlock>, id: string): DrawnBlock {
  const block = blocks[id];
  if (block === undefined) throw new Error(`The project has no block ${id}`);
  return block;
}

function expectNear(first: number, second: number): void {
  expect(Math.abs(first - second)).toBeLessThan(TOLERANCE_PX);
}

function socketX(block: DrawnBlock): number {
  return block.left + (block.bodyWidth - PLUG_WIDTH) * block.scale;
}

function checkStarts(blocks: Record<string, DrawnBlock>): void {
  const plain = find(blocks, 's1');
  const named = find(blocks, 's2');
  expect(plain.valueBoxes).toEqual([]);
  // Its outline has no T-shaped socket cut into its right edge, so it has fewer edges.
  expect(plain.edges.length).toBeLessThan(named.edges.length);
  expect(named.valueBoxes).toHaveLength(1);
  expectNear(named.valueBoxes[0]?.left ?? NaN, socketX(named));
}

function checkPluggedGrowth(blocks: Record<string, DrawnBlock>): void {
  const typed = find(blocks, 'n1');
  const plugged = find(blocks, 'n2');
  const divide = find(blocks, 'dv');
  expectNear(find(blocks, 'p1').top - typed.top, ROW_HEIGHT * typed.scale);
  expectNear(find(blocks, 'p2').top - plugged.top, divide.bottom - divide.top);
  expectNear(divide.left, socketX(plugged));
}

function checkRows(blocks: Record<string, DrawnBlock>): void {
  const distance = find(blocks, 'di');
  const plus = find(blocks, 'pl');
  const [y1, x2, y2] = distance.valueBoxes.map((valueBox) => valueBox.top);
  expectNear(plus.left, socketX(distance));
  expectNear(y1 ?? NaN, plus.bottom);
  expectNear((x2 ?? NaN) - (y1 ?? NaN), ROW_HEIGHT * distance.scale);
  expectNear((y2 ?? NaN) - (x2 ?? NaN), ROW_HEIGHT * distance.scale);
}

function checkPlainValues(blocks: Record<string, DrawnBlock>): void {
  for (const id of ['nb', 'tx', 'yn', 'fp']) {
    const block = find(blocks, id);
    expect(block.valueBoxes).toHaveLength(1);
    expect(block.valueBoxes[0]?.hasOutline).toBe(false);
    expectNear(block.valueBoxes[0]?.right ?? NaN, block.left + block.bodyWidth * block.scale);
  }
  expectNear(find(blocks, 'fp').left, socketX(find(blocks, 'p1')));
}

// A block with slots is wider than its body: its value boxes reach out past the right edge.
function hasSockets(block: DrawnBlock): boolean {
  return block.right - block.left > block.bodyWidth * block.scale + TOLERANCE_PX;
}

function checkWordsAndEdges(blocks: Record<string, DrawnBlock>): void {
  for (const block of Object.values(blocks)) {
    const words = hasSockets(block) ? block.words : [];
    for (const word of words) expect(word.right).toBeLessThanOrEqual(socketX(block) + TOLERANCE_PX);
    expect(block.edges.every((edge) => Number.isInteger(edge))).toBe(true);
  }
}

const CHECKS: [string, (blocks: Record<string, DrawnBlock>) => void][] = [
  [
    'a start with no name has no socket; with a name, its value box sits in the socket',
    checkStarts,
  ],
  ['a plugged block grows its slot, so the mouth below starts lower', checkPluggedGrowth],
  ['many inputs go in rows: a tall plugged block pushes the rows below it down', checkRows],
  ['a plain value block is just its value, with no outline of its own', checkPlainValues],
  ['no words run under a socket, and every outline edge lies on a whole px', checkWordsAndEdges],
];

for (const deviceScaleFactor of [1, 3]) {
  test.describe(`at ${deviceScaleFactor}x`, () => {
    test.use({ deviceScaleFactor });

    for (const [name, check] of CHECKS) {
      test(name, async ({ page }) => {
        check(await openShapes(page));
      });
    }
  });
}
