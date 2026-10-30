import type { Page } from '@playwright/test';
import { EXAMPLE_SECONDS } from './example-record.ts';
import type { ExampleRecord, HeardNote } from './example-record.ts';

/** What v3 did with an example, and its canvas as a PNG data URL, 1200 by 900 with the origin in the middle. */
export type V3Record = ExampleRecord & { png: string };

// A createjs part of v3's canvas, which some examples leave unmade.
type Shown = { visible: boolean };
// The parts of v3 the recorder reads. v3 keeps them in top-level names that only page code can see.
type V3Turtle = {
  name: string;
  x: number;
  y: number;
  orientation: number;
  inTrash: boolean;
  container: Shown | null;
  imageContainer: Shown | null;
};
type V3Activity = {
  logo: { synth: { trigger: (...args: unknown[]) => unknown } };
  turtles: {
    turtleList: V3Turtle[];
    running: () => boolean;
    borderContainer: Shown | null;
  };
  blocksContainer: Shown | null;
  stage: { update: () => void };
  textMsg: (message: unknown, ...rest: unknown[]) => unknown;
  errorMsg: (message: unknown, ...rest: unknown[]) => unknown;
  _doFastButton: () => void;
  _doHardStopButton: () => void;
  hideMsgs: () => void;
  hideGrids: () => void;
};
declare const globalActivity: V3Activity;
declare const Tone: { now: () => number };
declare const DRUMNAMES: string[][];
declare const NOISENAMES: string[][];

type ExampleRecordWithoutTimes = Omit<ExampleRecord, 'isFinished' | 'endTime'>;
// What the page keeps while v3 plays.
type V3Log = { start: number; notes: HeardNote[]; printed: string[]; errors: string[] };

const LOAD_TIMEOUT_MS = 60_000;
// v3 finishes setting up a little after its first blocks show, and draws loaded blocks a few at a time.
const V3_SETTLE_MS = 1500;
const BLOCKS_SETTLE_MS = 3000;
const POLL_MS = 250;
// v3 may take a few seconds to start its turtles after Play, while it loads sounds.
const START_TIMEOUT_MS = 5000;
const MS_PER_SECOND = 1000;
// v3 says it stopped while its last note still moves the turtle, so the drawing is read a little later.
const TAIL_MS = 2000;
// Every run picks the same "random" numbers, so a run of v3 repeats. Ours has its own, so they differ.
const SEED = 1;

// Runs in the page before v3: v3's Math.random gives the same numbers every time (mulberry32).
// Set through Reflect, as our own code never touches Math.random.
function seedRandomInPage(seed: number): void {
  let state = seed;
  Reflect.set(Math, 'random', () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  });
}

// Runs in the page: v3's note names, like `F#5` or `B♭4`, as Hz in equal temperament from A4 = 440.
function hzInPage(note: unknown): number | null {
  if (typeof note === 'number') return note;
  const parts = /^([A-Ga-g])([#♯b♭x𝄪𝄫]*)(-?\d+)$/u.exec(String(note));
  if (parts === null) return null;
  const [, letter = 'A', signs = '', octave = '4'] = parts;
  const steps: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const shifts: Record<string, number> = { '#': 1, '♯': 1, b: -1, '♭': -1, x: 2, '𝄪': 2, '𝄫': -2 };
  const shift = (signs.match(/./gu) ?? []).reduce((sum, sign) => sum + (shifts[sign] ?? 0), 0);
  const fromA4 = (steps[letter.toUpperCase()] ?? 0) + shift + (Number(octave) - 4) * 12;
  return 440 * 2 ** (fromA4 / 12);
}

// Runs in the page: every note v3's synth is asked to play, every print and every error, then Play.
function hookAndPlayInPage(): void {
  // Put on the page by recordV3Example, from hzInPage above.
  const hzOf = Reflect.get(window, 'v3HzOf') as typeof hzInPage;
  const drums = new Set([...DRUMNAMES, ...NOISENAMES].map((entry) => entry[1]));
  const log: V3Log = { start: Tone.now(), notes: [], printed: [], errors: [] };
  Reflect.set(window, 'v3ExampleLog', log);
  const activity = globalActivity;
  const { synth } = activity.logo;
  const trigger = synth.trigger;
  synth.trigger = (...args: unknown[]) => {
    const [turtle, notes, length, instrument, , , , future] = args;
    const name = String(instrument);
    const isDrum = drums.has(name);
    for (const note of Array.isArray(notes) ? notes : [notes]) {
      const at = Tone.now() + Number(future ?? 0) - log.start;
      const hz = isDrum ? null : hzOf(note);
      log.notes.push({ at, hz, length: Number(length), instrument: name, voice: String(turtle) });
    }
    return trigger(...args);
  };
  const { textMsg, errorMsg } = activity;
  activity.textMsg = (message, ...rest) => {
    log.printed.push(String(message));
    return textMsg.call(activity, message, ...rest);
  };
  activity.errorMsg = (message, ...rest) => {
    log.errors.push(String(message));
    return errorMsg.call(activity, message, ...rest);
  };
  activity._doFastButton();
}

// Runs in the page: v3 stops, and what it played, printed and where its turtles ended.
function readEndInPage(): ExampleRecordWithoutTimes {
  const activity = globalActivity;
  activity._doHardStopButton();
  const living = activity.turtles.turtleList.filter((turtle) => !turtle.inTrash);
  const turtles = living.map((turtle) => ({
    name: turtle.name,
    x: turtle.x,
    y: turtle.y,
    heading: turtle.orientation,
  }));
  // Made by hookAndPlayInPage above, so it has this shape.
  const log = Reflect.get(window, 'v3ExampleLog') as V3Log;
  return { ...log, turtles };
}

// Runs in the page: v3's canvas as a PNG. Everything but the pen's drawing is hidden first: blocks, turtles,
// the border, messages, grids and pictures, which our SVG leaves out too.
function readDrawingInPage(): string {
  const activity = globalActivity;
  const hide = (part: Shown | null) => {
    if (part !== null) part.visible = false;
  };
  hide(activity.blocksContainer);
  hide(activity.turtles.borderContainer);
  activity.hideMsgs();
  activity.hideGrids();
  for (const turtle of activity.turtles.turtleList) {
    hide(turtle.container);
    hide(turtle.imageContainer);
  }
  activity.stage.update();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1200, 900];
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas');
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (const id of ['myCanvas', 'overlayCanvas']) {
    const layer = document.getElementById(id);
    if (layer instanceof HTMLCanvasElement) context.drawImage(layer, 0, 0);
  }
  // A picture from another site taints v3's canvas, which then can't be read: the PNG is left empty.
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

async function openV3(page: Page, v3Url: string, blocksText: string): Promise<void> {
  await page.addInitScript(seedRandomInPage, SEED);
  await page.goto(v3Url);
  await page.waitForFunction(
    `typeof globalActivity !== 'undefined' && globalActivity.blocks?.blockList?.length > 0`,
    undefined,
    { timeout: LOAD_TIMEOUT_MS },
  );
  await page.waitForTimeout(V3_SETTLE_MS);
  await page.evaluate(`globalActivity.sendAllToTrash(false, false)`);
  // JSON text is also a JavaScript value, so the blocks go into the page as they are.
  await page.evaluate(`globalActivity.blocks.loadNewBlocks(${blocksText})`);
  await page.waitForTimeout(BLOCKS_SETTLE_MS);
}

/** Opens an example in v3, presses Play, and records it until it stops or the time runs out. */
export async function recordV3Example(
  page: Page,
  v3Url: string,
  blocksText: string,
): Promise<V3Record> {
  await openV3(page, v3Url, blocksText);
  await page.evaluate(`window.v3HzOf = ${hzInPage.toString()}`);
  await page.evaluate(hookAndPlayInPage);
  const started = Date.now();
  // A program that ends at once may never be seen running, so not seeing it start is no error.
  await page
    .waitForFunction(`globalActivity.turtles.running()`, undefined, { timeout: START_TIMEOUT_MS })
    .catch(() => undefined);
  let isFinished = false;
  while (!isFinished && Date.now() - started < EXAMPLE_SECONDS * MS_PER_SECOND) {
    await page.waitForTimeout(POLL_MS);
    isFinished = !(await page.evaluate(`globalActivity.turtles.running()`));
  }
  const endTime = (Date.now() - started) / MS_PER_SECOND;
  if (isFinished) await page.waitForTimeout(TAIL_MS);
  const end = await page.evaluate(readEndInPage);
  return { ...end, png: await page.evaluate(readDrawingInPage), isFinished, endTime };
}
