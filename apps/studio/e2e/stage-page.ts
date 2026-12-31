import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { openFile } from './open-project-page';
import { workspace } from './workspace-page';

/** What the page heard: each oscillator start's audio time, and the audio time of each line painted. */
export type Recording = { noteStarts: number[]; paints: number[] };

/** Opens a project from `tests/projects` through My Projects. */
export async function openTestProject(page: Page, fileName: string): Promise<void> {
  await openFile(page, {
    name: fileName,
    mimeType: 'application/json',
    buffer: readFileSync(new URL(`../tests/projects/${fileName}`, import.meta.url)),
  });
}

/** Opens the test project with a slot for every picker. */
export async function openPickerProject(page: Page): Promise<void> {
  await openApp(page);
  await openTestProject(page, 'every-picker.json');
  // My Projects hands focus back to the project title as it closes, so wait for that first.
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toBeHidden();
}

/** Opens the picker of one slot in the workspace. */
export async function openPicker(page: Page, slot: RegExp): Promise<void> {
  // By keyboard, so no banner or card over the slot can take the press.
  await workspace(page).getByRole('button', { name: slot }).focus();
  await page.keyboard.press('Enter');
}

/** Opens the wheel picker of one slot in the workspace. */
export async function openWheel(page: Page, slot: RegExp): Promise<Locator> {
  await openPicker(page, slot);
  // Found by its class, as on a phone My Projects can still be closing behind it.
  const wheel = page.locator('.rbs-picker-panel .rbs-wheel');
  await expect(wheel).toBeVisible();
  return wheel;
}

// Runs in the page before the app: notes are read where they reach the speakers, lines where they reach the canvas.
function listenInPage(): void {
  const recording: Recording = { noteStarts: [], paints: [] };
  const contexts: AudioContext[] = [];
  Reflect.set(window, 'rbsRecording', recording);
  const NativeAudioContext = window.AudioContext;
  window.AudioContext = class extends NativeAudioContext {
    constructor(options?: AudioContextOptions) {
      super(options);
      contexts.push(this);
    }
  };
  // Read with Reflect, as the methods are called again on their own objects below.
  const nativeStart: unknown = Reflect.get(OscillatorNode.prototype, 'start');
  const nativeStroke: unknown = Reflect.get(CanvasRenderingContext2D.prototype, 'stroke');
  if (typeof nativeStart !== 'function' || typeof nativeStroke !== 'function') return;
  OscillatorNode.prototype.start = function (...startArguments: [number?]) {
    // Tone starts its helper sources at time 0; only notes are booked ahead.
    const when = startArguments[0] ?? 0;
    if (when > 0) recording.noteStarts.push(when);
    Reflect.apply(nativeStart, this, startArguments);
  };
  CanvasRenderingContext2D.prototype.stroke = function (...strokeArguments: [Path2D?]) {
    const audioTime = contexts[0]?.currentTime;
    if (audioTime !== undefined) recording.paints.push(audioTime);
    Reflect.apply(nativeStroke, this, strokeArguments);
  };
}

/** From the next page load on, records every note start and every painted line. */
export async function recordSoundAndDrawing(page: Page): Promise<void> {
  await page.addInitScript(listenInPage);
}

export function readRecording(page: Page): Promise<Recording> {
  return page.evaluate(() => {
    const recording: unknown = Reflect.get(window, 'rbsRecording');
    // Made by listenInPage above, so it has this shape.
    return recording as Recording;
  });
}

// The stage has three canvases, bottom to top: backdrop, drawing, sprites.
const BACKDROP_CANVAS = 0;
const DRAWING_CANVAS = 1;
const SPRITE_CANVAS = 2;

function stageCanvases(page: Page): Locator {
  return page.getByRole('img', { name: 'The stage picture' }).locator('canvas');
}

/** How many pixels of the drawing differ from its top-left corner, which is empty. */
export function countDrawnPixels(page: Page): Promise<number> {
  return countPixelsUnlikeCorner(page, DRAWING_CANVAS);
}

/** How many pixels of the backdrop (background and grids) differ from its top-left corner. */
export function countBackdropPixels(page: Page): Promise<number> {
  return countPixelsUnlikeCorner(page, BACKDROP_CANVAS);
}

function countPixelsUnlikeCorner(page: Page, canvasIndex: number): Promise<number> {
  return stageCanvases(page)
    .nth(canvasIndex)
    .evaluate((canvas: HTMLCanvasElement) => {
      const context = canvas.getContext('2d');
      if (context === null) return 0;
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let drawn = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        const isBackground = [0, 1, 2, 3].every(
          (channel) => pixels[index + channel] === pixels[channel],
        );
        if (!isBackground) drawn += 1;
      }
      return drawn;
    });
}

/** How far down the stage the turtles are, from 0 (top) to 1 (bottom): the middle of every sprite pixel. */
export function spriteHeightShare(page: Page): Promise<number> {
  return stageCanvases(page)
    .nth(SPRITE_CANVAS)
    .evaluate((canvas: HTMLCanvasElement) => {
      const context = canvas.getContext('2d');
      if (context === null) return -1;
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let rowTotal = 0;
      let count = 0;
      for (let index = 3; index < pixels.length; index += 4) {
        if (pixels[index] === 0) continue;
        rowTotal += Math.floor((index - 3) / 4 / canvas.width);
        count += 1;
      }
      return count === 0 ? -1 : rowTotal / count / canvas.height;
    });
}

/** Waits until the run has started and then ended, as the status bar says. */
export async function waitForRunToEnd(page: Page, timeout: number): Promise<void> {
  const status = page.getByRole('contentinfo', { name: 'Status' });
  await expect(status).toContainText('Running');
  await expect(status).toContainText('Stopped', { timeout });
}
