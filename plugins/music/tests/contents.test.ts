import { expect, test } from 'vitest';
import main from '../main';
import memory from '../memory';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

// The core set of blocks.
const CORE_SET = [
  'note',
  'rest',
  'dot',
  'tie',
  'note-value',
  'set-tempo',
  'master-tempo',
  'set-meter',
  'on-every-beat',
  'on-every-note',
  'beat-count',
  'notes-played',
  'whole-notes-played',
  'pitch',
  'pitch-number',
  'hertz',
  'step-pitch',
  'sharp',
  'flat',
  'current-pitch',
  'pitch-as',
  'set-key',
  'movable-do',
  'scalar-interval',
  'set-instrument',
  'vibrato',
  'staccato',
  'slur',
  'set-volume',
  'crescendo',
  'set-master-volume',
  'change-master-volume',
];

test('every block of the core set is still there, as released names never change', () => {
  expect(blocks.map((block) => block.name)).toEqual(expect.arrayContaining(CORE_SET));
});

test('every block sits in a palette that main.ts lists', () => {
  const paletteNames = (main.palettes ?? []).map((palette) => palette.name);
  for (const block of blocks) expect(paletteNames).toContain(block.palette);
});

test('every setting has English words, and one word for each choice', () => {
  for (const setting of main.settings ?? []) {
    expect(setting.label).toBe(`music.settings.${setting.name}.label`);
    expect(english.settings).toHaveProperty([setting.name, 'help']);
    const choices = setting.type === 'choice' ? setting.choices : [];
    for (const choice of choices) expect(english.settings).toHaveProperty([setting.name, choice]);
  }
});

test('music sends notePlayed, tempoChanged, meterChanged and keyChanged, and adds the pitch and note-value slot types', () => {
  expect(main.messages).toEqual(['notePlayed', 'tempoChanged', 'meterChanged', 'keyChanged']);
  expect(main.slotTypes?.map((slotType) => slotType.name)).toEqual(['pitch', 'note-value']);
});

test('a new thread starts at the very start of the music, with no note being built', () => {
  expect(memory.thread).toMatchObject({
    wholeNotesPlayed: { top: 0, bottom: 1 },
    stretch: null,
    building: null,
    tied: null,
    beatHooks: [],
  });
});

test('A thread started by when-i-receive copies tempo, key, instrument and volume from the sender', () => {
  expect(memory.copyFromStarter).toEqual(
    expect.arrayContaining(['tempo', 'key', 'instrument', 'volume']),
  );
});

test('the Status tool shows each thread’s tempo, meter, key, instrument, volume, place in the music, beat, bar, last pitch and the note sounding now', () => {
  const thread = memory.thread;
  if (typeof thread !== 'object' || memory.shared === undefined) throw new Error('No memory');

  expect(memory.showInStatus).toEqual(['sounding']);
  expect(Object.keys(memory.statusFields?.(thread, memory.shared) ?? {})).toEqual([
    'tempo',
    'current-meter',
    'key',
    'instrument',
    'volume',
    'whole-notes-played',
    'beat-count',
    'bar-count',
    'current-pitch',
  ]);
});

test('shared memory starts with no master tempo changes, full master volume, no beat helpers, nothing played and no slider dragged', () => {
  expect(memory.shared).toEqual({
    masterTempo: [],
    masterVolume: 100,
    beatHelperOwners: {},
    playedByStack: {},
    draggedSlider: null,
    draggedGroove: null,
  });
});
