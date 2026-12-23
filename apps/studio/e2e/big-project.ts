import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openFile } from './open-project-page';
import { bodyOf } from './pointer-page';

/** Where each stack sits and how many blocks it has: a Start holding waits. */
export type StackPlan = { x: number; y: number; blocks: number };

/** The time between screen frames, in ms: the median and the slowest 5%. */
export type FrameTimes = { median: number; slowest95: number };

type ProjectBlock = {
  name: string;
  slots: Record<string, string | number>;
  inside?: Record<string, string>;
  next?: string;
};

type Blocks = Record<string, ProjectBlock>;

// Each stack is a Start, then waits of `waitSeconds`, one under the other.
function addStackBlocks(blocks: Blocks, stack: number, plan: StackPlan, waitSeconds: number) {
  const id = (index: number) => `s${stack}b${index}`;
  blocks[id(0)] = { name: 'logic.start', slots: { name: '' }, inside: { do: id(1) } };
  for (let index = 1; index < plan.blocks; index++) {
    const isLast = index === plan.blocks - 1;
    blocks[id(index)] = {
      name: 'logic.wait',
      slots: { seconds: waitSeconds },
      ...(isLast ? {} : { next: id(index + 1) }),
    };
  }
}

/** A project file with one stack for each plan, as the text a user would open. */
export function makeBigProject(title: string, plans: StackPlan[], waitSeconds: number): string {
  const blocks: Blocks = {};
  plans.forEach((plan, stack) => {
    addStackBlocks(blocks, stack, plan, waitSeconds);
  });
  const stacks = plans.map((plan, stack) => ({ top: `s${stack}b0`, x: plan.x, y: plan.y }));
  const now = '2026-10-22T00:00:00Z';
  return JSON.stringify({
    format: 1,
    id: 'p_big',
    title,
    created: now,
    modified: now,
    app: '0.1.0',
    plugins: [{ name: 'logic', version: 1 }],
    settings: {},
    pluginData: {},
    assets: [],
    stacks,
    blocks,
  });
}

/** Opens a project file and waits until its title shows. Gives the time it took, in ms. */
export async function openBigProject(page: Page, title: string, text: string): Promise<number> {
  const started = performance.now();
  await openFile(page, {
    name: 'big.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toHaveCount(0);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  return Math.round(performance.now() - started);
}

const DRAG_STEPS = 60;
// Fewer frames than this means the page was frozen, so there is no frame time to trust.
const LEAST_FRAMES = 3;

// A fast computer hides slow code, so the check runs 4 times slower, like a mid-range laptop.
const MID_LAPTOP_SLOWDOWN = 4;

/** Makes the page's processor this many times slower, as on a mid-range laptop. Chromium only. */
export async function slowDownLikeMidLaptop(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: MID_LAPTOP_SLOWDOWN });
}

/** Records how long each screen frame takes, from now on. */
export function startFrameClock(page: Page): Promise<void> {
  return page.evaluate(() => {
    const frames: number[] = [];
    Reflect.set(window, 'frameTimes', frames);
    let last = performance.now();
    const tick = (now: number): void => {
      frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** The frame times since `startFrameClock`, to a tenth of a millisecond. */
export async function readFrameTimes(page: Page): Promise<FrameTimes> {
  const frames = await page.evaluate(() => {
    const times: unknown = Reflect.get(window, 'frameTimes');
    return Array.isArray(times) ? times.filter((time) => typeof time === 'number') : [];
  });
  // The first frame waited for what started the watch, so it doesn't count.
  const counted = frames.slice(1);
  if (counted.length < LEAST_FRAMES) throw new Error(`Only ${counted.length} frames were drawn`);
  const sorted = counted.toSorted((first, second) => first - second);
  const at = (share: number): number => sorted[Math.floor(share * (sorted.length - 1))] ?? 0;
  return { median: Math.round(at(0.5) * 10) / 10, slowest95: Math.round(at(0.95) * 10) / 10 };
}

/** Drags a block by small steps, as a hand would, and gives the frame times while it moved. */
export async function measureDrag(page: Page, block: Locator): Promise<FrameTimes> {
  await startFrameClock(page);
  const from = await bodyOf(block);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= DRAG_STEPS; step++) {
    await page.mouse.move(from.x + step * 5, from.y + step * 3);
  }
  await page.mouse.up();
  return readFrameTimes(page);
}
