import type { TemplateBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { MUSIC_TEMPLATES } from '../../../plugins/music/templates';
import { projectOfExamples } from './example-project';
import { runMusicText } from './music-base';

const SOL_4_NOTE: TemplateBlock = { name: 'music.note', inside: { do: [{ name: 'music.pitch' }] } };

// The hertz, to the nearest whole one, that a palette template plays with a sol 4 note inside it.
async function hertzPlayedBy(templateName: string): Promise<number[]> {
  const template = MUSIC_TEMPLATES.find((each) => each.name === templateName);
  if (template === undefined) throw new Error(`No template ${templateName}`);
  const block = { ...template.block, inside: { do: [SOL_4_NOTE] } };
  const run = await runMusicText(await projectOfExamples([block]));
  return run.bookings.notes.map((note) => Math.round(note.hz));
}

test('the 50 cents template moves sol 4 (392 hertz) half a semitone up', async () => {
  expect(await hertzPlayedBy('fifty-cents')).toEqual([403]);
});

test('the major 3 template plays sol 4 with ti 4 (494 hertz)', async () => {
  expect(await hertzPlayedBy('major-3')).toEqual([392, 494]);
});

test('the perfect 5 template plays sol 4 with re 5 (587 hertz)', async () => {
  expect(await hertzPlayedBy('perfect-5')).toEqual([392, 587]);
});
