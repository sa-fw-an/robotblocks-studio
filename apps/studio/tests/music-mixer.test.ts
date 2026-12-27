import type { PlainObject, Project, ThreadId } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { messagesDelivered } from '../../../base/kernel/tests/test-plugins';
import type { MusicMixerService } from '../../../plugins/music/services';
import type { HitBooking, NoteBooking } from '../../../plugins/sound/services';
import { runMusicText } from './music-base';
import { block, noteOf, projectText, times } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { blockNamed, hearMessages, makeTestPlugin, openProject, playFrom } from './test-base';
import { quietSoundService, runLive, startTestBase } from './test-base';

const TUNE = { tune: [noteOf('1/4', 'la')] };

// The project, with music's data made from the ids of its stacks.
function withMix(text: string, mixOf: (tops: string[]) => PlainObject): string {
  // Cast: the text was made by projectText, so it is a project.
  const project = JSON.parse(text) as Project;
  project.pluginData = { music: mixOf(project.stacks.map(({ top }) => top)) };
  return JSON.stringify(project);
}

const firstAt40 = ([first = '']: string[]) => ({ stackVolumes: { [first]: 40 } });

async function bookedMixes(stacks: TestBlock[][], mixOf: (tops: string[]) => PlainObject) {
  const result = await runMusicText(withMix(projectText(stacks, TUNE), mixOf));
  expect(result.errors).toEqual([]);
  return result.bookings.notes.map(({ mixVolume }) => mixVolume);
}

test("an action a stack runs, listens with or runs on every beat plays at that stack's volume", async () => {
  const run = [block('logic.do', { name: 'tune' })];
  const listen = [
    block('logic.listen', { event: 'go', action: 'tune' }),
    block('logic.broadcast', { name: 'go' }),
  ];
  const beats = [block('music.on-every-beat', { action: 'tune' }), noteOf('1/4')];

  expect(await bookedMixes([listen], firstAt40)).toEqual([40]);
  expect(new Set(await bookedMixes([beats], firstAt40))).toEqual(new Set([40]));
  expect(await bookedMixes([run], firstAt40)).toEqual([40]);
});

test('two stacks that run one action each play it at their own volume', async () => {
  const run = [block('logic.do', { name: 'tune' })];

  expect((await bookedMixes([run, run], firstAt40)).toSorted()).toEqual([40, undefined]);
});

test('a crescendo keeps its own volumes inside a turned down stack', async () => {
  const swell = [block('music.crescendo', { value: 20 }, times(2, noteOf('1/4')))];
  const text = projectText([swell]);

  const plain = (await runMusicText(text)).bookings.notes;
  const mixed = (await runMusicText(withMix(text, firstAt40))).bookings.notes;

  expect(mixed).toEqual(plain.map((note) => ({ ...note, mixVolume: 40 })));
});

type MovedMix = (thread: ThreadId) => number;

// The real music plugin, on a sound that keeps each booking and each move of the mix.
async function startMixer(text: string) {
  const booked: (NoteBooking | HitBooking)[] = [];
  const moved: number[] = [];
  const sound = makeTestPlugin('sound', [], {
    start(api) {
      const play = (note: NoteBooking) => booked.push(note);
      api.services.provide('sound', { ...quietSoundService, play });
      api.services.provide('sound.mix', {
        moveThreads: (mixOf: MovedMix) => moved.push(mixOf(1)),
      });
    },
  });
  const base = await startTestBase(['logic', 'music'], [sound]);
  openProject(base, text);
  const mixer = base.kernel.apiFor('music').services.get<MusicMixerService>('music.mixer');
  return { base, mixer, booked, moved };
}

test('the Mixer lists the Starts that sound, also through an action, and leaves out one that only prints', async () => {
  const sings = [noteOf('1/4')];
  const prints = [block('logic.print', { value: 'hi' })];
  const runs = [block('logic.do', { name: 'tune' })];
  const { mixer } = await startMixer(projectText([sings, prints, runs], TUNE));

  expect(mixer.listStacks().map(({ name, place }) => [name, place])).toEqual([
    ['voice 1', 0],
    ['voice 3', 2],
  ]);
});

test('a drag sounds from the next note and in a held one, and is one undo step once saved', async () => {
  const { base, mixer, booked, moved } = await startMixer(projectText([times(4, noteOf('1/4'))]));
  const stack = mixer.listStacks()[0]?.stack ?? '';
  const saved = base.program.save();
  await base.engine.play(1);
  base.clock.advance(0.025);

  mixer.dragVolume(stack, 70);
  mixer.dragVolume(stack, 30);
  expect(moved).toEqual([70, 30]);
  expect(base.program.save()).toBe(saved);
  base.clock.advance(1);
  expect(booked.at(-1)?.mixVolume).toBe(30);

  mixer.saveVolume(stack, 30);
  expect(mixer.listStacks()[0]?.volume).toBe(30);
  base.program.undo();
  expect(mixer.listStacks()[0]?.volume).toBe(100);
  expect(base.program.read().pluginData).toEqual({});
});

test('a slider held through the end of a loop pass is still heard in the next', async () => {
  const { base, mixer, booked } = await startMixer(
    projectText([[block('logic.repeat', { times: 2 }, [noteOf('1/4')])]]),
  );
  await playFrom(base, blockNamed(base, 'logic.repeat'), true);
  mixer.dragVolume(mixer.listStacks()[0]?.stack ?? '', 30);
  for (let tick = 0; tick < 80; tick++) base.clock.advance(0.025);

  expect(booked.length).toBeGreaterThan(2);
  expect(booked.at(-1)?.mixVolume).toBe(30);
});

test('an on-every-beat action moves the level of the stack that asked for it', async () => {
  const beats = [block('music.on-every-beat', { action: 'tune' }), noteOf('1/4')];
  const { base, mixer } = await startMixer(projectText([beats], TUNE));
  await base.engine.play(1);
  base.clock.advance(0.1);

  expect(mixer.stackOf(2)).toBe(mixer.listStacks()[0]?.stack);
});

test('an export in the middle of a run leaves the sliders on the run that plays', async () => {
  const { base, mixer, booked } = await startMixer(projectText([times(8, noteOf('1/4'))]));
  await base.engine.play(1);
  base.clock.advance(0.025);
  await base.kernel.apiFor('music').engine.renderHeadless(base.program.read(), { seed: 1 });

  mixer.dragVolume(mixer.listStacks()[0]?.stack ?? '', 30);
  base.clock.advance(1);

  expect(booked.at(-1)?.mixVolume).toBe(30);
});

test('a drag given up in the middle leaves the saved volume playing', async () => {
  const { base, mixer, moved } = await startMixer(projectText([times(4, noteOf('1/4'))]));
  await base.engine.play(1);
  base.clock.advance(0.025);

  mixer.dragVolume(null, 10);
  mixer.cancelDrag();

  expect(moved).toEqual([10, 100]);
});

test('Mute and Solo in the Mixer are the ones in the block menu', async () => {
  const { base, mixer } = await startMixer(projectText([[noteOf('1/4')], [noteOf('1/4')]]));
  const [first, second] = mixer.listStacks().map(({ stack }) => stack);

  mixer.toggleMute(first ?? '');
  mixer.toggleSolo(second ?? '');

  expect(base.program.read().pluginData.music).toEqual({ muted: [first], soloed: [second] });
  expect(mixer.listStacks().map(({ isSilent }) => isSilent)).toEqual([true, false]);
});

test('letting go of the slider of a stack someone else deleted changes nothing', async () => {
  const { base, mixer } = await startMixer(projectText([[noteOf('1/4')]]));
  const saved = base.program.save();
  const changes = hearMessages(base, 'program.changed');

  mixer.dragVolume('gone', 20);
  mixer.saveVolume('gone', 20);
  await runLive(base);

  expect(base.program.save()).toBe(saved);
  expect(changes).toEqual([]);
});

test('Mute and another stack’s Solo quieten a sound that plays already, and taking them off brings it back', async () => {
  const { base, mixer, moved } = await startMixer(
    projectText([times(4, noteOf('1/4')), times(4, noteOf('1/4'))]),
  );
  const [first = '', second = ''] = mixer.listStacks().map(({ stack }) => stack);
  mixer.saveVolume(first, 40);
  await base.engine.play(1);
  base.clock.advance(0.025);
  moved.length = 0;

  const mute = () => {
    mixer.toggleMute(first);
  };
  const soloOther = () => {
    mixer.toggleSolo(second);
  };
  for (const press of [mute, mute, soloOther, soloOther]) {
    press();
    await messagesDelivered();
  }

  expect(moved).toEqual([0, 40, 0, 40]);
});
