import { makeFraction } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import beatCount from '../blocks/beat-count';
import masterTempo from '../blocks/master-tempo';
import note from '../blocks/note';
import notesPlayed from '../blocks/notes-played';
import onEveryBeat from '../blocks/on-every-beat';
import onEveryNote from '../blocks/on-every-note';
import setMeter from '../blocks/set-meter';
import setTempo from '../blocks/set-tempo';
import wholeNotesPlayed from '../blocks/whole-notes-played';
import { makeFakeWorld, runBlock } from './fake-world';

const ACTIONS = {
  'logic.action': [
    { id: 'act1', slots: { name: 'Clap' } },
    { id: 'act2', slots: { name: 'Stomp' } },
  ],
};

test('set tempo changes this thread from its next note on, and says so', () => {
  const world = makeFakeWorld();

  runBlock(setTempo, world, { bpm: 120, 'beat-value': '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(world.now).toBe(0.5);
  expect(world.sent[0]).toEqual({
    name: 'music.tempoChanged',
    runTime: 0,
    data: { thread: 1, bpm: 120, isMaster: false },
  });
});

test('Tempo changes in the middle of a song: the next notes start where the old tempo left off', () => {
  const world = makeFakeWorld();

  runBlock(note, world, { value: '1/4' });
  runBlock(setTempo, world, { bpm: 60, 'beat-value': '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(world.now).toBe(2 / 3 + 1);
});

test('master tempo changes the tempo every thread follows, unless it set its own', () => {
  const world = makeFakeWorld();
  runBlock(masterTempo, world, { bpm: 120, 'beat-value': '1/4' });
  runBlock(note, world, { value: '1/4' });
  expect(world.now).toBe(0.5);

  runBlock(setTempo, world, { bpm: 60, 'beat-value': '1/4' });
  runBlock(masterTempo, world, { bpm: 240, 'beat-value': '1/4' });
  runBlock(note, world, { value: '1/4' });
  expect(world.now).toBe(1.5);
});

test('set meter changes the beats per bar and the beat value, and says so', () => {
  const world = makeFakeWorld();

  runBlock(setMeter, world, { beats: 3, value: '1/4' });

  expect(world.sent).toMatchObject([
    { name: 'music.meterChanged', data: { beatsPerBar: 3, beatValue: '1/4' } },
  ]);
});

test('beat count is the beat of the bar, from 1, counted exactly', () => {
  const world = makeFakeWorld();
  runBlock(setMeter, world, { beats: 3, value: '1/4' });
  const counts: unknown[] = [];

  for (let beat = 0; beat < 4; beat++) {
    counts.push(runBlock(beatCount, world));
    runBlock(note, world, { value: '1/4' });
  }

  expect(counts).toEqual([1, 2, 3, 1].map((count) => makeFraction(count, 1)));
});

test('beat count halfway through a beat gives the part of the beat too: 3/2', () => {
  const world = makeFakeWorld();

  runBlock(note, world, { value: '1/8' });

  expect(runBlock(beatCount, world)).toEqual(makeFraction(3, 2));
});

test('notes played of a value of 0 gives 0', () => {
  expect(runBlock(notesPlayed, makeFakeWorld(), { value: 0 })).toBe(0);
});

test('notes played and whole notes played count what this thread has played, exactly', () => {
  const world = makeFakeWorld();
  runBlock(note, world, { value: '1/12' });
  runBlock(note, world, { value: '1/4' });

  expect(runBlock(wholeNotesPlayed, world)).toEqual(makeFraction(1, 3));
  expect(runBlock(notesPlayed, world, { value: '1/4' })).toEqual(makeFraction(4, 3));
  expect(runBlock(notesPlayed, world, { value: '1/12' })).toEqual(makeFraction(4, 1));
});

test('on every beat starts the action as a helper thread at the exact time of each beat', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });

  runBlock(onEveryBeat, world, { action: 'clap' });
  runBlock(note, world, { value: '1/2' });
  runBlock(note, world, { value: '1/8' });
  runBlock(note, world, { value: '1/8' });

  expect(world.started).toEqual([
    { top: 'act1', runTime: 0, isHelper: true },
    { top: 'act1', runTime: 2 / 3, isHelper: true },
    { top: 'act1', runTime: 4 / 3, isHelper: true },
  ]);
});

test('two actions on every beat both start, and the same one twice starts once', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });

  for (const action of ['clap', 'stomp', 'clap']) runBlock(onEveryBeat, world, { action });
  runBlock(note, world, { value: '1/4' });

  expect(world.started.map((helper) => helper.top).sort()).toEqual(['act1', 'act2']);
});

test('on every note runs the action inside this thread at the start of each note', () => {
  const world = makeFakeWorld({ stacks: ACTIONS });

  runBlock(onEveryNote, world, { action: 'Clap' });
  runBlock(onEveryNote, world, { action: 'Clap' });
  runBlock(note, world, { value: '1/2' });
  runBlock(note, world, { value: '1/4' });

  expect(world.started).toEqual([]);
  expect(world.ran.map((ran) => ran.runTime)).toEqual([0, 4 / 3]);
});

test('a beat hook naming an action that does not exist stops the thread with a kind error', () => {
  expect(() => runBlock(onEveryBeat, makeFakeWorld(), { action: 'nothing' })).toThrow('noAction');
});

// A program whose tempo block a test can change while the notes play. The fake world runs every block as `block1`.
function worldWithTempoBlock(name: string) {
  const blocks: Project['blocks'] = {
    block1: { name, slots: { bpm: 60, 'beat-value': '1/4' } },
  };
  const world = makeFakeWorld({ blocks });
  const typeTempo = (bpm: number) => {
    blocks.block1 = { name, slots: { bpm, 'beat-value': '1/4' } };
  };
  return { world, typeTempo };
}

test('a set tempo changed while the program plays is heard from the next note on', () => {
  const { world, typeTempo } = worldWithTempoBlock('music.set-tempo');
  runBlock(setTempo, world, { bpm: 60, 'beat-value': '1/4' });
  runBlock(note, world, { value: '1/4' });

  typeTempo(120);
  runBlock(note, world, { value: '1/4' });

  expect(world.now).toBe(1 + 1 / 2);
  expect(world.sent).toContainEqual({
    name: 'music.tempoChanged',
    runTime: 1,
    data: { thread: 1, bpm: 120, isMaster: false },
  });
});

test('a master tempo changed while the program plays changes every thread that follows it', () => {
  const { world, typeTempo } = worldWithTempoBlock('music.master-tempo');
  runBlock(masterTempo, world, { bpm: 60, 'beat-value': '1/4' });

  typeTempo(240);
  runBlock(note, world, { value: '1/4' });

  expect(world.now).toBe(1 / 4);
});
