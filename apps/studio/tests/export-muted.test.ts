import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readMidi } from '../../../plugins/export-midi/tests/read-midi';
import { exportWith, startExportBase } from './export-base';
import { noteOf, projectText } from './music-rhythm-project';
import { openProject } from './test-base';

const LA_4_KEY = 69;
const NOTE_ON = 0x90;

// Two Starts: the first plays sol 4 and is muted, the second plays la 4.
function mutedFirstStart(): string {
  // Cast: the text was made just above by projectText, so it is a project.
  const project = JSON.parse(projectText([[noteOf('1/4')], [noteOf('1/4', 'la')]])) as Project;
  const muted = project.stacks[0]?.top ?? '';
  project.pluginData = { music: { muted: [muted], soloed: [] } };
  return JSON.stringify(project);
}

function midiKeys(bytes: Uint8Array): number[] {
  const events = readMidi(bytes).tracks.flat();
  return events.flatMap((event) => {
    const [status, key] = event.bytes;
    return status !== undefined && (status & 0xf0) === NOTE_ON && key !== undefined ? [key] : [];
  });
}

test('a muted Start is left out of the ABC and the MIDI export alike', async () => {
  const { base } = await startExportBase('export-song.json', ['export-abc']);
  openProject(base, mutedFirstStart());

  const abc = new TextDecoder().decode((await exportWith(base, 'export-abc.abc')).bytes);
  const midi = (await exportWith(base, 'export-midi.midi')).bytes;

  expect(abc).not.toContain('voice 1');
  expect(abc).toContain('A4 |]');
  expect(midiKeys(midi)).toEqual([LA_4_KEY]);
});
