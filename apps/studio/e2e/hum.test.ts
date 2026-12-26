import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseFromProjectMenu } from './project-menu-page';
import { readTrackStates } from './media-streams';
import { openTool } from './tool-page';
import { workspaceBlocks } from './workspace-page';

const NOTES = ['do 4', 'do 4', 'sol 4', 'sol 4', 'la 4', 'la 4', 'sol 4'];

// Runs in the page before the app: the microphone hears someone sing the first line of a well-known tune.
function singIntoMicrophone(): void {
  const streams: MediaStream[] = [];
  Reflect.set(window, 'rbsStreams', streams);
  navigator.mediaDevices.getUserMedia = () => {
    const context = new AudioContext();
    const voice = new OscillatorNode(context, { type: 'triangle' });
    const level = new GainNode(context, { gain: 0 });
    const microphone = new MediaStreamAudioDestinationNode(context);
    voice.connect(level).connect(microphone);
    // Two thirds of a second is a quarter note at the project's tempo, 90.
    [262, 262, 392, 392, 440, 440, 392].forEach((hertz, index) => {
      const at = context.currentTime + 0.3 + index * (2 / 3);
      voice.frequency.setValueAtTime(hertz, at);
      level.gain.setTargetAtTime(0.3, at, 0.01);
      level.gain.setTargetAtTime(0, at + 0.55, 0.01);
    });
    voice.start();
    streams.push(microphone.stream);
    return Promise.resolve(microphone.stream);
  };
}

async function openHum(page: Page): Promise<Locator> {
  await page.addInitScript(singIntoMicrophone);
  return openTool(page, 'Hum to blocks');
}

test('a tune hummed into the microphone shows its notes, becomes blocks, and one undo takes them back', async ({
  page,
}) => {
  const tool = await openHum(page);

  await tool.getByRole('button', { name: 'Record' }).click();
  // The tune lasts 5 seconds.
  await expect(tool.getByText('0:05 / 3:00')).toBeVisible({ timeout: 15_000 });
  await tool.getByRole('button', { name: 'Stop' }).click();

  const notes = tool.getByRole('group', { name: 'Notes of your tune' });
  await expect(notes.getByRole('button')).toHaveText(NOTES);
  expect(await readTrackStates(page)).toEqual([['ended']]);
  await tool.getByRole('button', { name: 'Make blocks' }).click();
  await expect(tool.getByRole('button', { name: 'Update blocks' })).toBeVisible();
  // Each note is a note block with a pitch inside.
  await expect(workspaceBlocks(page)).toHaveCount(NOTES.length * 2);
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect(workspaceBlocks(page)).toHaveCount(0);
});

test('a new project, or closing the tool, lets go of the microphone', async ({ page }) => {
  const tool = await openHum(page);
  await tool.getByRole('button', { name: 'Record' }).click();
  await expect.poll(() => readTrackStates(page)).toEqual([['live']]);

  await chooseFromProjectMenu(page, 'New');
  await expect.poll(() => readTrackStates(page)).toEqual([['ended']]);

  await tool.getByRole('button', { name: 'Record' }).click();
  await expect.poll(() => readTrackStates(page)).toEqual([['ended'], ['live']]);
  await tool.getByRole('button', { name: 'Close', exact: true }).click();
  // It asks first, as the recording would be lost.
  const question = page.getByRole('alertdialog');
  await question.getByRole('button', { name: 'Close', exact: true }).click();
  await expect.poll(() => readTrackStates(page)).toEqual([['ended'], ['ended']]);
});
