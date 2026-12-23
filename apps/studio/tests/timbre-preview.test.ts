import type { PlainObject, TemplateBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listPreviewSteps } from '../../../plugins/timbre/preview-steps';
import { projectOfExamples } from './example-project';
import { startExportBase } from './export-base';
import { openProject } from './test-base';

// The first block of the project file gets this id.
const TIMBRE_ID = 'b0';

// What the Timbre tool's Play plays for this timbre block: each step's seconds and rounded hertz.
async function previewOf(timbre: TemplateBlock, pluginData: PlainObject = {}) {
  const { base } = await startExportBase('timbre-bell.json', ['tools', 'timbre']);
  const start = { name: 'logic.start', inside: { do: [{ name: 'music.note' }] } };
  const project = JSON.parse(await projectOfExamples([timbre, start])) as object; // The test's own file.
  openProject(base, JSON.stringify({ ...project, pluginData }));
  const steps = await listPreviewSteps(base.kernel.apiFor('timbre'), {
    top: TIMBRE_ID,
    instrument: 'timbre.custom',
  });
  return steps.map(({ seconds, notes }) => [
    Number(seconds.toFixed(2)),
    notes.map((note) => Math.round(note.hz)),
  ]);
}

async function paletteTimbre(): Promise<TemplateBlock> {
  const { base } = await startExportBase('timbre-bell.json', ['tools', 'timbre']);
  const template = base.kernel.registry.templates.get('timbre.timbre');
  if (template === undefined) throw new Error('The palette has no timbre template');
  return template.block;
}

// At tempo 90 a 1/4 note is two thirds of a second.
const SOL_MI_SOL = [
  [0.67, [392]],
  [0.67, [330]],
  [1.33, [392]],
];

test("the palette's timbre block comes with sol, mi, sol, and Play plays just those", async () => {
  expect(await previewOf(await paletteTimbre())).toEqual(SOL_MI_SOL);
});

test('a soloed Start in the program does not silence the preview', async () => {
  const project = JSON.parse(
    await projectOfExamples([await paletteTimbre(), { name: 'logic.start' }]),
  ) as { stacks: { top: string }[] }; // The test's own file.
  const soloed = [project.stacks[1]?.top ?? ''];

  expect(await previewOf(await paletteTimbre(), { music: { soloed, muted: [] } })).toEqual(
    SOL_MI_SOL,
  );
});

test('a repeat inside the timbre counts, as in a program', async () => {
  const note = { name: 'music.note', inside: { do: [{ name: 'music.pitch' }] } };
  const repeat = { name: 'logic.repeat', slots: { times: 2 }, inside: { do: [note] } };

  expect(await previewOf({ name: 'timbre.timbre', inside: { do: [repeat] } })).toEqual([
    [0.67, [392]],
    [0.67, [392]],
  ]);
});
