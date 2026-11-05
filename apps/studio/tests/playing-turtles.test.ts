import type { Booking, HeadlessRender } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { StageBookings, StagePictureService } from '../../../plugins/stage/services';
import { effectLookAt } from '../../../plugins/stage/sprite-effects';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// One Start block that plays sol 4, then a kick drum, each a quarter note.
const PROJECT = {
  format: 1,
  id: 'p_playing_turtle',
  title: 'Playing turtle',
  created: '2026-11-05T00:00:00Z',
  modified: '2026-11-05T00:00:00Z',
  app: '0.8.6',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', slots: { name: '' }, inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'd1' } },
    d1: { name: 'drums.play-drum', slots: { drum: 'kick' } },
  },
};

async function renderSong(): Promise<{ base: TestBase; render: HeadlessRender }> {
  const base = await startTestBase(['logic', 'stage', 'turtle', 'sound', 'music', 'drums']);
  openProject(base, JSON.stringify(PROJECT));
  const api = base.kernel.apiFor('turtle');
  return { base, render: await api.engine.renderHeadless(api.program.read()) };
}

function noteStarts(render: HeadlessRender): number[] {
  return render.messages.flatMap((message) => {
    const data = message.data;
    const isNote = message.name === 'music.notePlayed' && typeof data === 'object' && data !== null;
    return isNote && 'start' in data && typeof data.start === 'number' ? [data.start] : [];
  });
}

// The stage records exactly StageBookings under its names (stage-booking.ts), so an effect is read as one.
function effectTimes(render: HeadlessRender, kind: string): number[] {
  return render.bookings.flatMap((booking) => {
    if (booking.name !== 'stage.effect') return [];
    const { effect } = booking.data as StageBookings['stage.effect'];
    return effect.kind === kind ? [booking.runTime] : [];
  });
}

// The turtle's size in the stage's own replay of the render, at this run time.
function turtleScaleAt(base: TestBase, bookings: readonly Booking[], runTime: number): number {
  const stage = base.kernel.apiFor('turtle').services.get<StagePictureService>('stage.picture');
  const dueBookings = bookings.filter((booking) => booking.runTime <= runTime);
  // The turtle is the one sprite 40 stage units wide; a ♪ is 18.
  const turtle = stage.pictureAfter(dueBookings).sprites.find(({ sprite }) => sprite.size === 40);
  return effectLookAt(turtle?.effect, runTime, false).scale;
}

test('a render of a turtle playing a note and a drum books a pulse and a ♪ at each', async () => {
  const { render } = await renderSong();

  const starts = noteStarts(render);

  expect(starts).toHaveLength(2);
  expect(effectTimes(render, 'grow')).toEqual(starts);
  expect(effectTimes(render, 'rise')).toEqual(starts);
});

test('the replayed turtle is bigger just after a note starts, and its own size long after', async () => {
  const { base, render } = await renderSong();
  const [, kickStart = 0] = noteStarts(render);

  const scales = [kickStart + 0.1, kickStart + 1].map((runTime) =>
    turtleScaleAt(base, render.bookings, runTime),
  );

  expect(scales[0]).toBeGreaterThan(1.1);
  expect(scales[1]).toBe(1);
});
