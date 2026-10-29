import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { Plain } from '../v3-examples/read-v3-file.ts';
import type { Sound } from './measure.ts';
import { startRecording, stopRecording } from './tap.ts';

// After a run ends, the last note's release still sounds for a while.
const TAIL_MS = 1500;
const RUN_TIMEOUT_MS = 60_000;
// v3 draws loaded blocks a few at a time, and loads samples on the first Play.
const V3_SETTLE_MS = 2000;

// v3 keeps its activity in a top-level `let`, which only code run in the page itself can name.
const V3_ACTIVITY = 'globalActivity';

async function openV3(page: Page, v3Url: string): Promise<void> {
  await page.goto(v3Url);
  await page.waitForFunction(
    `typeof ${V3_ACTIVITY} !== 'undefined' && ${V3_ACTIVITY}.blocks?.blockList?.length > 0`,
    undefined,
    { timeout: RUN_TIMEOUT_MS },
  );
}

async function playV3Once(page: Page): Promise<void> {
  await page.evaluate(`${V3_ACTIVITY}._doFastButton()`);
  await page.waitForFunction(`${V3_ACTIVITY}.turtles.running()`, undefined, {
    timeout: RUN_TIMEOUT_MS,
  });
  await page.waitForFunction(`!${V3_ACTIVITY}.turtles.running()`, undefined, {
    timeout: RUN_TIMEOUT_MS,
  });
  await page.waitForTimeout(TAIL_MS);
}

/** Plays a v3 project in v3 twice and records the second run, once every sample has loaded. */
export async function recordV3(page: Page, v3Url: string, blocks: Plain[][]): Promise<Sound> {
  await openV3(page, v3Url);
  await page.evaluate(`${V3_ACTIVITY}.sendAllToTrash(false, false)`);
  // JSON text is also a JavaScript value, so the blocks go into the page as they are.
  await page.evaluate(`${V3_ACTIVITY}.blocks.loadNewBlocks(${JSON.stringify(blocks)})`);
  await page.waitForTimeout(V3_SETTLE_MS);
  await playV3Once(page);
  await startRecording(page);
  await playV3Once(page);
  return stopRecording(page);
}

async function openOurs(page: Page, oursUrl: string, project: Plain): Promise<void> {
  await page.goto(oursUrl);
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });
  await welcome.getByRole('button', { name: /^Skip/ }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Settings' })
    .getByRole('button', { name: 'My projects…' })
    .click();
  await page.getByLabel('Open a file…').setInputFiles({
    name: 'compare.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  });
}

async function playOursOnce(page: Page): Promise<void> {
  const status = page.getByRole('contentinfo', { name: 'Status' });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(status).toContainText('Running', { timeout: RUN_TIMEOUT_MS });
  await expect(status).toContainText('Stopped', { timeout: RUN_TIMEOUT_MS });
  await page.waitForTimeout(TAIL_MS);
}

/** Plays our converted project twice and records the second run, as for v3. */
export async function recordOurs(page: Page, oursUrl: string, project: Plain): Promise<Sound> {
  await openOurs(page, oursUrl, project);
  await playOursOnce(page);
  await startRecording(page);
  await playOursOnce(page);
  return stopRecording(page);
}
