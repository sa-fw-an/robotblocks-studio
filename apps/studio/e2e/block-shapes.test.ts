import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { openTestProject } from './stage-page';

// Block sizes in whole px.
const ARM_WIDTH = 12;
const PLUG_WIDTH = 12;
const ROW_HEIGHT = 32;
const TOLERANCE_PX = 0.5;

/** One drawn block, read from its SVG outline: where it is on the page and where its tabs and notches are. */
type DrawnBlock = {
  left: number;
  top: number;
  scale: number;
  bodyWidth: number;
  // x of each tab's and notch's left side, in the outline's own px, in drawing order.
  tabs: number[];
  notches: number[];
  edges: number[];
  valueBoxes: { left: number; top: number; height: number; fill: string }[];
};

function readBlocks(page: Page): Promise<Record<string, DrawnBlock>> {
  return page.evaluate(() => {
    const blocks: Record<string, DrawnBlock> = {};
    for (const element of document.querySelectorAll<HTMLElement>('[data-block]')) {
      const svg = element.querySelector<SVGSVGElement>(':scope > svg.rbs-outline');
      const path = svg?.querySelector('path')?.getAttribute('d') ?? '';
      if (svg === null) continue;
      const box = svg.getBoundingClientRect();
      const bodyWidth = svg.width.baseVal.value;
      const tabs = [...path.matchAll(/H ([\d.]+) v [\d.]+ h -([\d.]+)/g)];
      const notches = [...path.matchAll(/H ([\d.]+) v [\d.]+ h [\d.]+/g)];
      const valueBoxes = [...element.querySelectorAll(':scope > .rbs-value-box')].map((value) => {
        const valueBox = value.getBoundingClientRect();
        const fill = getComputedStyle(value.querySelector('path') ?? value).fill;
        return { left: valueBox.left, top: valueBox.top, height: valueBox.height, fill };
      });
      blocks[element.dataset.block ?? ''] = {
        left: box.left,
        top: box.top,
        scale: box.width / bodyWidth,
        bodyWidth,
        tabs: tabs.map((match) => Number(match[1]) - Number(match[2])),
        notches: notches.map((match) => Number(match[1])),
        edges: [...path.matchAll(/[HV] (-?[\d.]+)/g)].map((match) => Number(match[1])),
        valueBoxes,
      };
    }
    return blocks;
  });
}

function pageX(block: DrawnBlock, x: number): number {
  return block.left + x * block.scale;
}

function find(blocks: Record<string, DrawnBlock>, id: string): DrawnBlock {
  const block = blocks[id];
  if (block === undefined) throw new Error(`The gallery has no block ${id}`);
  return block;
}

async function openGallery(page: Page): Promise<Record<string, DrawnBlock>> {
  await openApp(page);
  await openTestProject(page, 'shape-gallery.json');
  await expect(page.getByText('Shape gallery')).toBeVisible();
  return readBlocks(page);
}

// Each pair is a holder and the first block in its mouth; then a block and the block below it.
const INSIDE_MOUTH = [
  ['s1', 'r1'],
  ['r1', 'n1'],
  ['n1', 'p1'],
  ['s2', 'r2'],
  ['r2', 'd2'],
  ['d2', 'n2'],
  ['n2', 'p2'],
  ['s3', 'i3'],
  ['i3', 'r3'],
  ['r3', 'st3'],
  ['f3', 'pr4'],
];
const LAST_IN_MOUTH = INSIDE_MOUTH.filter(([holder]) => !['s3', 'r3'].includes(holder ?? ''));
const BELOW = [
  ['st3', 'pr3'],
  ['pr3', 'sp3'],
  ['i3', 'f3'],
];
const PLUGGED = [
  ['i3', 'm3'],
  ['m3', 'pl3'],
  ['st3', 'no3'],
  ['no3', 'an3'],
];

function expectSameX(what: string, first: number, second: number): void {
  expect.soft(Math.abs(first - second), what).toBeLessThan(TOLERANCE_PX);
}

function checkTabsBelow(blocks: Record<string, DrawnBlock>): void {
  for (const [aboveId = '', belowId = ''] of BELOW) {
    const above = find(blocks, aboveId);
    const below = find(blocks, belowId);
    expectSameX(
      `the tab of ${aboveId} in the notch of ${belowId}`,
      pageX(above, above.tabs.at(-1) ?? NaN),
      pageX(below, below.notches[0] ?? NaN),
    );
    expectSameX(`${belowId} below ${aboveId}`, above.left, below.left);
  }
}

function checkMouths(blocks: Record<string, DrawnBlock>): void {
  for (const [holderId = '', insideId = ''] of INSIDE_MOUTH) {
    const holder = find(blocks, holderId);
    const inside = find(blocks, insideId);
    expectSameX(
      `${insideId} against the arm of ${holderId}`,
      inside.left,
      pageX(holder, ARM_WIDTH),
    );
    expectSameX(
      `${insideId} on the mouth tab of ${holderId}`,
      pageX(holder, holder.tabs[0] ?? NaN),
      pageX(inside, inside.notches[0] ?? NaN),
    );
  }
}

function checkFeet(blocks: Record<string, DrawnBlock>): void {
  for (const [holderId = '', insideId = ''] of LAST_IN_MOUTH) {
    const holder = find(blocks, holderId);
    const last = find(blocks, insideId);
    expectSameX(
      `${insideId} in the foot of ${holderId}`,
      pageX(holder, holder.notches.at(-1) ?? NaN),
      pageX(last, last.tabs.at(-1) ?? NaN),
    );
  }
}

function checkSockets(blocks: Record<string, DrawnBlock>): void {
  for (const [blockId = '', valueId = ''] of PLUGGED) {
    const block = find(blocks, blockId);
    expectSameX(
      `${valueId} in the socket of ${blockId}`,
      find(blocks, valueId).left,
      pageX(block, block.bodyWidth - PLUG_WIDTH),
    );
  }
  for (const [id, block] of Object.entries(blocks)) {
    for (const valueBox of block.valueBoxes) {
      expectSameX(
        `a value box of ${id}`,
        valueBox.left,
        pageX(block, block.bodyWidth - PLUG_WIDTH),
      );
      expect.soft(valueBox.height, id).toBeCloseTo(ROW_HEIGHT * block.scale, 1);
    }
  }
}

function checkWholePixels(blocks: Record<string, DrawnBlock>): void {
  for (const [id, block] of Object.entries(blocks)) {
    expect
      .soft(
        block.edges.filter((edge) => !Number.isInteger(edge)),
        id,
      )
      .toEqual([]);
  }
}

for (const deviceScaleFactor of [1, 3]) {
  test.describe(`at ${deviceScaleFactor}x`, () => {
    test.use({ deviceScaleFactor });

    test('tabs sit in notches, plugs in sockets, and every straight edge on a whole px', async ({
      page,
    }) => {
      const blocks = await openGallery(page);

      checkTabsBelow(blocks);
      checkMouths(blocks);
      checkFeet(blocks);
      checkSockets(blocks);
      checkWholePixels(blocks);
    });
  });
}

test('an empty slot is drawn as a dent in the block’s colour, not a white box', async ({
  page,
}) => {
  const blocks = await openGallery(page);

  // A start's empty name is hidden, so print's empty value is the empty slot here.
  const emptyValue = find(blocks, 'pr3').valueBoxes[0];
  const filledName = find(blocks, 's3').valueBoxes[0];
  expect(emptyValue?.fill).toBeDefined();
  expect(emptyValue?.fill).not.toBe(filledName?.fill);
});
