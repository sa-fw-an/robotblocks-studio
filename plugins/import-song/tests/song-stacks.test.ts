import { readFraction } from '@rbs/plugin-api';
import type { Fraction, ProjectSlotValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { NewBlock } from '../../tools/services';
import type { ImportedNote, ImportedPart, ImportedSong, SongChange } from '../services';
import { songStacks } from '../song-stacks';

const SHARP_NAMES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'ti'];
const C4 = 60;
const E4 = 64;
const G4 = 67;

// A stand-in for music's spelling: sharps, and the key's tonic after the name, so a test sees which key spelled it.
function spellPitch(semitones: number, key: { tonic: string }) {
  const name = `${SHARP_NAMES[semitones % 12] ?? ''}${key.tonic === 'C' ? '' : ` in ${key.tonic}`}`;
  return { name, octave: Math.floor(semitones / 12) };
}

function time(text: string): Fraction {
  const fraction = readFraction(text);
  if (fraction === undefined) throw new Error(`${text} is not a fraction`);
  return fraction;
}

function note(key: number, start: string, length: string): ImportedNote {
  return { key, start: time(start), length: time(length) };
}

function part(notes: ImportedNote[], more: Partial<ImportedPart> = {}): ImportedPart {
  return { name: '', instrument: 'sound.piano', isDrums: false, notes, ...more };
}

// A pitch `{ name: 'do', octave: 4 }` reads as `do 4`.
function slotText(value: ProjectSlotValue): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value !== 'object' || value === null) return '';
  return Object.values(value)
    .map((part) => JSON.stringify(part).replaceAll('"', ''))
    .join(' ');
}

// Each block as a line, its slot values after its name, the blocks in its mouths indented below it.
function outline(block: NewBlock, indent = ''): string[] {
  const slots = Object.values(block.slots ?? {}).map(slotText);
  const line = `${indent}${[block.name, ...slots].join(' ')}`;
  const inside = Object.values(block.inside ?? {}).flat();
  return [line, ...inside.flatMap((child) => outline(child, `${indent}  `))];
}

// The blocks inside the instrument of the first part's stack.
function playedBlocks(song: ImportedSong): string[] {
  const stack = songStacks(song, spellPitch)[0]?.stacks[0];
  if (stack === undefined) return [];
  const instrument = stack.inside?.do?.find((block) => block.name === 'music.set-instrument');
  return (instrument?.inside?.do ?? []).flatMap((block) => outline(block));
}

test('notes one after another each become a note holding its pitch', () => {
  const song = { changes: [], parts: [part([note(C4, '0', '1/4'), note(E4, '1/4', '1/2')])] };

  expect(playedBlocks(song)).toEqual([
    'music.note 1/4',
    '  music.pitch do 4',
    'music.note 1/2',
    '  music.pitch mi 4',
  ]);
});

test('notes that start and end together become one note with several pitches, low to high', () => {
  const song = { changes: [], parts: [part([note(G4, '0', '1'), note(C4, '0', '1')])] };

  expect(playedBlocks(song)).toEqual(['music.note 1', '  music.pitch do 4', '  music.pitch sol 4']);
});

test('a long note under two short ones is cut where they change, in a tie that holds it', () => {
  const long = note(C4, '0', '1/2');
  const song = { changes: [], parts: [part([long, note(E4, '0', '1/4'), note(G4, '1/4', '1/4')])] };

  expect(playedBlocks(song)).toEqual([
    'music.tie',
    '  music.note 1/4',
    '    music.pitch do 4',
    '    music.pitch mi 4',
    '  music.note 1/4',
    '    music.pitch do 4',
    '    music.pitch sol 4',
  ]);
});

// Every voice stack of the first part, each as its outline.
function voiceOutlines(song: ImportedSong): string[][] {
  return (songStacks(song, spellPitch)[0]?.stacks ?? []).map((stack) => outline(stack));
}

// C3 held for a half note under E4 and G4 struck twice, a quarter note each.
function heldBassUnderChords(): ImportedNote[] {
  const chords = ['0', '1/4'].flatMap((start) => [note(E4, start, '1/4'), note(G4, start, '1/4')]);
  return [note(48, '0', '1/2'), ...chords];
}

test('a held bass note under repeated chords is held once, in its own voice', () => {
  const song = { changes: [], parts: [part(heldBassUnderChords(), { name: 'Piano' })] };

  const [chords, bass] = voiceOutlines(song);

  expect(chords?.filter((line) => line.includes('music.note'))).toEqual([
    '    music.note 1/4',
    '    music.note 1/4',
  ]);
  expect(bass).toEqual([
    'logic.start Piano 2',
    '  music.set-instrument sound.piano',
    '    music.note 1/2',
    '      music.pitch do 3',
  ]);
});

test('every voice starts at the song start and has the tempo change at its time, so voices stay together', () => {
  const changes: SongChange[] = [
    { at: time('0'), kind: 'tempo', quartersPerMinute: 120 },
    { at: time('1/4'), kind: 'tempo', quartersPerMinute: 60 },
  ];
  const song = { changes, parts: [part(heldBassUnderChords())] };

  const voices = voiceOutlines(song);

  expect(voices.map((voice) => voice.filter((line) => line.includes('set-tempo')))).toEqual([
    ['  music.set-tempo 120 1/4', '    music.set-tempo 60 1/4'],
    ['  music.set-tempo 120 1/4', '      music.set-tempo 60 1/4'],
  ]);
  expect(voices[1]?.slice(3)).toEqual([
    '    music.tie',
    '      music.note 1/4',
    '        music.pitch do 3',
    '      music.set-tempo 60 1/4',
    '      music.note 1/4',
    '        music.pitch do 3',
  ]);
});

test('a part that needs no extra voice still gives one stack', () => {
  const long = note(C4, '0', '1/2');
  const song = { changes: [], parts: [part([long, note(E4, '0', '1/4'), note(G4, '1/4', '1/4')])] };

  expect(voiceOutlines(song)).toHaveLength(1);
});

test('a note of a key that is still sounding goes in its own voice', () => {
  const song = { changes: [], parts: [part([note(C4, '0', '1/2'), note(C4, '1/4', '1/2')])] };

  expect(
    voiceOutlines(song).map((voice) => voice.filter((line) => line.includes('music.note'))),
  ).toEqual([['    music.note 1/2'], ['    music.note 1/4', '    music.note 1/2']]);
});

test('a drum part is never split into voices, even when its hits overlap', () => {
  const hits = [
    { ...note(36, '0', '1/2'), drum: 'kick' },
    { ...note(36, '1/4', '1/2'), drum: 'kick' },
  ];
  const drums = part(hits, { isDrums: true, instrument: '' });

  expect(songStacks({ changes: [], parts: [drums] }, spellPitch)[0]?.stacks).toHaveLength(1);
});

test('a gap between notes, and before the first, becomes a rest', () => {
  const song = { changes: [], parts: [part([note(C4, '1/4', '1/4'), note(E4, '3/4', '1/4')])] };

  expect(playedBlocks(song)).toEqual([
    'music.note 1/4',
    '  music.rest',
    'music.note 1/4',
    '  music.pitch do 4',
    'music.note 1/4',
    '  music.rest',
    'music.note 1/4',
    '  music.pitch mi 4',
  ]);
});

test('eighth-note triplets keep their exact value, 1/12', () => {
  const triplets = ['0', '1/12', '1/6'].map((start) => note(C4, start, '1/12'));
  const song = { changes: [], parts: [part(triplets)] };

  expect(playedBlocks(song).filter((line) => !line.startsWith(' '))).toEqual([
    'music.note 1/12',
    'music.note 1/12',
    'music.note 1/12',
  ]);
});

test("a pitch the file spells keeps its spelling; any other is spelled in the song's key", () => {
  const spelled = { ...note(C4 + 3, '0', '1/4'), pitch: { name: 'mib', octave: 4 } };
  const changes: SongChange[] = [
    { at: time('0'), kind: 'key', key: { tonic: 'F', mode: 'major' } },
  ];
  const song = { changes, parts: [part([spelled, note(C4 + 10, '1/4', '1/4')])] };

  expect(playedBlocks(song)).toContain('  music.pitch mib 4');
  expect(playedBlocks(song)).toContain('  music.pitch la# in F 4');
});

test('a part starts with the tempo, meter and key, then its instrument, and takes its name', () => {
  const changes: SongChange[] = [
    { at: time('0'), kind: 'tempo', quartersPerMinute: 89.99996 },
    { at: time('0'), kind: 'meter', beats: 6, beatValue: time('1/8') },
    { at: time('0'), kind: 'key', key: { tonic: 'D', mode: 'minor' } },
  ];
  const song = {
    changes,
    parts: [part([note(C4, '0', '1')], { name: 'Violin', instrument: 'sound.violin' })],
  };

  const stack = songStacks(song, spellPitch)[0]?.stacks[0];

  expect(stack === undefined ? [] : outline(stack).slice(0, 5)).toEqual([
    'logic.start Violin',
    '  music.set-tempo 90 1/4',
    '  music.set-meter 6 1/8',
    '  music.set-key D minor',
    '  music.set-instrument sound.violin',
  ]);
});

test('a tempo change while a note is held goes inside its tie, between the notes', () => {
  const changes: SongChange[] = [{ at: time('1/4'), kind: 'tempo', quartersPerMinute: 60 }];
  const song = { changes, parts: [part([note(C4, '0', '1/2')])] };

  expect(playedBlocks(song)).toEqual([
    'music.tie',
    '  music.note 1/4',
    '    music.pitch do 4',
    '  music.set-tempo 60 1/4',
    '  music.note 1/4',
    '    music.pitch do 4',
  ]);
});

test('a change between two notes goes before the second', () => {
  const changes: SongChange[] = [{ at: time('1/4'), kind: 'tempo', quartersPerMinute: 60 }];
  const song = { changes, parts: [part([note(C4, '0', '1/4'), note(E4, '1/4', '1/4')])] };

  expect(playedBlocks(song)).toEqual([
    'music.note 1/4',
    '  music.pitch do 4',
    'music.set-tempo 60 1/4',
    'music.note 1/4',
    '  music.pitch mi 4',
  ]);
});

test('staccato notes next to each other play inside one staccato block', () => {
  const short = [note(C4, '0', '1/4'), note(E4, '1/4', '1/4')].map((each) => ({
    ...each,
    isStaccato: true,
  }));
  const song = { changes: [], parts: [part([...short, note(G4, '1/2', '1/4')])] };

  expect(playedBlocks(song)).toEqual([
    'music.staccato',
    '  music.note 1/4',
    '    music.pitch do 4',
    '  music.note 1/4',
    '    music.pitch mi 4',
    'music.note 1/4',
    '  music.pitch sol 4',
  ]);
});

test('notes play inside a set-volume block of their volume, and a rest between them keeps it', () => {
  const quiet = [note(C4, '0', '1/4'), note(E4, '1/2', '1/4')].map((each) => ({
    ...each,
    volume: 30,
  }));
  const loud = { ...note(G4, '3/4', '1/4'), volume: 80, isStaccato: true };
  const song = { changes: [], parts: [part([...quiet, loud])] };

  expect(playedBlocks(song)).toEqual([
    'music.set-volume 30',
    '  music.note 1/4',
    '    music.pitch do 4',
    '  music.note 1/4',
    '    music.rest',
    '  music.note 1/4',
    '    music.pitch mi 4',
    'music.set-volume 80',
    '  music.staccato',
    '    music.note 1/4',
    '      music.pitch sol 4',
  ]);
});

test('a long note under staccato notes is held whole, not cut short or struck again', () => {
  const short = [E4, G4, E4 + 1].map((key, index) => ({
    ...note(key, `${String(index)}/4`, '1/4'),
    isStaccato: true,
  }));
  const song = { changes: [], parts: [part([note(48, '0', '3/4'), ...short])] };

  const blocks = playedBlocks(song);

  expect(blocks.filter((line) => !line.includes('music.pitch'))).toEqual([
    'music.tie',
    '  music.note 1/4',
    '  music.note 1/4',
    '  music.note 1/4',
  ]);
});

test('a new volume under a held note waits for the held note to end', () => {
  const held = { ...note(C4, '0', '1/2'), volume: 30 };
  const louder = [note(E4, '1/4', '1/4'), note(G4, '1/2', '1/4')].map((each) => ({
    ...each,
    volume: 80,
  }));
  const song = { changes: [], parts: [part([held, ...louder])] };

  expect(playedBlocks(song).filter((line) => !line.includes('music.pitch'))).toEqual([
    'music.set-volume 30',
    '  music.tie',
    '    music.note 1/4',
    '    music.note 1/4',
    'music.set-volume 80',
    '  music.note 1/4',
  ]);
});

test('a drum part plays its kit sounds for their lengths, with no instrument or key', () => {
  const kick = { ...note(36, '0', '1/16'), drum: 'kick' };
  const snare = { ...note(38, '1/4', '1/16'), drum: 'snare' };
  const changes: SongChange[] = [
    { at: time('0'), kind: 'key', key: { tonic: 'G', mode: 'major' } },
  ];
  const drums = part([kick, snare], { isDrums: true, instrument: '' });

  const stack = songStacks({ changes, parts: [drums] }, spellPitch)[0]?.stacks[0];

  expect(stack === undefined ? [] : outline(stack)).toEqual([
    'logic.start',
    '  music.note 1/16',
    '    drums.play-drum kick',
    '  music.note 3/16',
    '    music.rest',
    '  music.note 1/16',
    '    drums.play-drum snare',
  ]);
});

test('each stack comes with how many blocks it is', () => {
  const song = { changes: [], parts: [part([note(C4, '0', '1/4')])] };

  expect(songStacks(song, spellPitch)[0]?.blockCount).toBe(4);
});
