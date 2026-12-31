import { expect, test } from 'vitest';
import main from '../main';
import memory from '../memory';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

const RELEASED_BLOCKS = [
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
  'pickup',
  'tempo-for',
  'on-strong-beat',
  'on-weak-beat',
  'free-time',
  'bar-count',
  'tempo',
  'beat-factor',
  'current-meter',
  'accent',
  'set-instrument-volume',
  'set-pan',
  'volume',
  'instrument-volume',
  'multiply-note-value',
  'swing',
  'tuplet',
  'rhythm',
  'skip-notes',
  'backward',
  'duplicate',
  'note-seconds',
  'wait-beats',
  'neighbour',
  'glide',
  'staccato-factor',
  'slur-factor',
  'set-default-instrument',
  'harmonic',
  'tremolo',
  'chorus',
  'phaser',
  'distortion',
];

test('these released blocks are still there, as saved projects name them', () => {
  expect(blocks.map((block) => block.name)).toEqual(expect.arrayContaining(RELEASED_BLOCKS));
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
