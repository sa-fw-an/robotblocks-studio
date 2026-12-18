import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { workspaceBlocks } from './workspace-page';
import { chooseFromDropdown } from './dropdown-page';
import { showTool } from './tool-page';

// An ABC tune book of two tunes; the second has two voices, so it makes two Start stacks.
const TUNE_BOOK = [
  'X:1',
  'T:Jig',
  'L:1/8',
  'K:G',
  'GAB c2d |',
  '',
  'X:2',
  'T:Reel',
  'L:1/8',
  'V:1 name="Fiddle"',
  'V:2 clef=bass name="Bass"',
  'K:D',
  '[V:1] defg |',
  '[V:2] D,4 |',
].join('\n');

// A MusicXML score of one part, a violin, with one bar of two half notes.
const VIOLIN_SCORE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Violin</part-name>
    <midi-instrument id="P1-I1"><midi-program>41</midi-program></midi-instrument>
  </score-part></part-list>
  <part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    <note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration></note>
    <note><pitch><step>E</step><octave>5</octave></pitch><duration>2</duration></note>
  </measure></part>
</score-partwise>`;

async function openImportMusic(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Studio');
  return showTool(page, 'Import music');
}

async function chooseFile(tool: Locator, name: string, text: string): Promise<void> {
  const file = { name, mimeType: 'text/plain', buffer: Buffer.from(text) };
  await tool.getByLabel('Choose a music file').setInputFiles(file);
}

test('Import music reads an ABC tune book: choose a tune, then add its parts as Start stacks', async ({
  page,
}) => {
  const tool = await openImportMusic(page);
  const blocksBefore = await workspaceBlocks(page).count();

  await chooseFile(tool, 'tunes.abc', TUNE_BOOK);
  await chooseFromDropdown(tool, 'Tune', 'Reel');
  await expect(tool.getByRole('row', { name: /Fiddle/ })).toBeVisible();
  await tool.getByRole('button', { name: 'Add to project' }).click();

  await expect(tool.getByRole('status')).toHaveText(
    'The parts are added as Start stacks. One undo takes them all back.',
  );
  await expect(workspaceBlocks(page)).not.toHaveCount(blocksBefore);
});

test('Import music reads a MusicXML score and lists its part with its instrument', async ({
  page,
}) => {
  const tool = await openImportMusic(page);

  await chooseFile(tool, 'violin.musicxml', VIOLIN_SCORE);

  await expect(tool.getByRole('row', { name: /Violin/ })).toContainText('violin');
  await expect(tool.getByRole('button', { name: 'Add to project' })).toBeEnabled();
});

test("a file that isn't music is said kindly in the window, and nothing can be added", async ({
  page,
}) => {
  const tool = await openImportMusic(page);

  await chooseFile(tool, 'notes.xml', 'these are not notes');

  await expect(tool.getByRole('status')).toHaveText(
    'That file is not a MusicXML file: it is not XML, or it is broken.',
  );
  await expect(tool.getByRole('button', { name: 'Add to project' })).toBeDisabled();
});
