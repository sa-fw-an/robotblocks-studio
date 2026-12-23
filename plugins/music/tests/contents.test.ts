import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import memory from '../memory';
import english from '../text/en.json' with { type: 'json' };

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const NAME_RULE = /^[a-z][a-z0-9-]*$/;
const blocks = main.blocks ?? [];

// The core set of blocks, released in v0.1.0.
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

function readCodeFiles(): string[] {
  const rootFiles = readdirSync(PLUGIN_FOLDER).filter((file) => file.endsWith('.ts'));
  const blockFiles = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => `blocks/${file}`);
  return [...rootFiles, ...blockFiles].map((file) =>
    readFileSync(new URL(file, PLUGIN_FOLDER), 'utf8'),
  );
}

function findErrorCodes(): string[] {
  const codes = readCodeFiles().flatMap((code) => {
    return [...code.matchAll(/ctx\.fail\('([A-Za-z]+)'/g)].map((match) => match[1] ?? '');
  });
  return [...new Set(codes)].sort();
}

test('every block of the first release core set is still there, as released names never change', () => {
  expect(blocks.map((block) => block.name)).toEqual(expect.arrayContaining(CORE_SET));
});

test('main.ts lists every block file, each under its own file name', () => {
  const fileNames = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => file.slice(0, -3));

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('every block, slot and mouth name uses lowercase letters, digits and dashes', () => {
  for (const block of blocks) {
    const mouths = 'mouths' in block ? (block.mouths ?? []) : [];
    for (const name of [block.name, ...Object.keys(block.slots ?? {}), ...mouths]) {
      expect(name).toMatch(NAME_RULE);
    }
  }
});

test('every block has an English label and help text, and every slot an English name', () => {
  for (const block of blocks) {
    expect(english).toHaveProperty([block.name, 'label']);
    expect(english).toHaveProperty([block.name, 'help']);
    for (const slot of Object.keys(block.slots ?? {})) {
      expect(english).toHaveProperty([block.name, 'slots', slot]);
    }
  }
});

test('every dropdown choice has English words', () => {
  for (const block of blocks) {
    for (const slot of Object.values(block.slots ?? {})) {
      if (slot.type !== 'dropdown' || !Array.isArray(slot.options)) continue;
      for (const option of slot.options) {
        expect(english).toHaveProperty([block.name, 'options', option]);
      }
    }
  }
});

test('every block sits in a palette that main.ts lists, and every palette has a colour and a name', () => {
  const paletteNames = (main.palettes ?? []).map((palette) => palette.name);
  for (const block of blocks) expect(paletteNames).toContain(block.palette);
  for (const palette of main.palettes ?? []) {
    expect(colors).toHaveProperty(palette.color);
    expect(english.palettes).toHaveProperty(palette.name);
  }
  expect(main.colors).toBe(colors);
});

test('every setting has English words, and one word for each choice', () => {
  for (const setting of main.settings ?? []) {
    expect(setting.label).toBe(`music.settings.${setting.name}.label`);
    expect(english.settings).toHaveProperty([setting.name, 'help']);
    const choices = setting.type === 'choice' ? setting.choices : [];
    for (const choice of choices) expect(english.settings).toHaveProperty([setting.name, choice]);
  }
});

test('every error code the blocks use has English words, and no words are left unused', () => {
  expect(findErrorCodes()).toEqual(Object.keys(english.errors).sort());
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
  const threadFields = Object.keys(typeof memory.thread === 'object' ? memory.thread : {});

  expect(memory.showInStatus).toEqual([
    'tempo',
    'meter',
    'key',
    'instrument',
    'volume',
    'wholeNotesPlayed',
    'beat',
    'bar',
    'lastPitch',
    'sounding',
  ]);
  expect(threadFields).toEqual(expect.arrayContaining([...(memory.showInStatus ?? [])]));
});

test('shared memory starts with no master tempo changes, full master volume, no beat helpers and nothing played', () => {
  expect(memory.shared).toEqual({
    masterTempo: [],
    masterVolume: 100,
    beatHelperOwners: {},
    playedByStack: {},
  });
});
