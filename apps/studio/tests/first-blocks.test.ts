import { choosePlugins } from '@rbs/kernel';
import { makeEmptyProject } from '@rbs/program';
import { expect, test } from 'vitest';
import type { FirstBlocks } from '@rbs/app/storage';
import { findFirstBlocks } from '../src/presets/first-blocks';
import { findPreset } from '../src/presets/shipped-presets';
import { openProject, startTestBase } from './test-base';

const NO_CHANGES = { pluginsOn: [], pluginsOff: [] };

function projectWith(blocks: FirstBlocks) {
  const now = '2026-12-22T10:00:00.000Z';
  return { ...makeEmptyProject({ id: 'p_new', title: '', now, appVersion: '0.10.1' }), ...blocks };
}

// Opens the preset's first blocks with only its plugins on, and plays them to the end with no screen.
async function playFirstBlocks(presetId: string) {
  const base = await startTestBase(choosePlugins(findPreset(presetId, []), NO_CHANGES));
  const pluginsOn = base.kernel.plugins.map(({ info }) => info.name);
  const blocks = findFirstBlocks(presetId, pluginsOn);
  if (blocks === undefined) throw new Error(`${presetId} has no first blocks`);
  openProject(base, JSON.stringify(projectWith(blocks)));
  const { engine, program } = base.kernel.apiFor('turtle');
  return engine.renderHeadless(program.read());
}

test.each([
  ['starter', true],
  ['music', true],
  ['art', false],
  ['studio', true],
])(
  "the %s preset's first blocks open with no problems and draw; notes play: %s",
  async (id, hasNotes) => {
    const render = await playFirstBlocks(id);

    expect(render.bookings.some((booking) => booking.name === 'stage.drawing')).toBe(true);
    expect(render.messages.some((message) => message.name === 'music.notePlayed')).toBe(hasNotes);
  },
);

test('with music off, the first blocks only draw', () => {
  expect(findFirstBlocks('music', ['logic', 'stage', 'turtle'])).toBe(
    findFirstBlocks('art', ['logic', 'stage', 'turtle']),
  );
});

test('with the turtle off too, there are no first blocks', () => {
  expect(findFirstBlocks('music', ['logic', 'stage'])).toBeUndefined();
});
