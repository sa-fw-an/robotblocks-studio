import { expect, test } from 'vitest';
import type { ImportedNote, ImportedSong, SongChange } from '../services';
import { songStacks } from '../song-stacks';
import { C4, E4, G4, note, outline, part, playedBlocks, spellPitch, time } from './song-outline';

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

test('a quarter tone is its written pitch in a transpose by half a semitone', () => {
  const quarterSharp = { ...note(60.5, '0', '1/4'), pitch: { name: 'do', octave: 4 }, offset: 0.5 };

  expect(playedBlocks({ changes: [], parts: [part([quarterSharp])] })).toEqual([
    'music.note 1/4',
    '  music.transpose 0.5',
    '    music.pitch do 4',
  ]);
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
  expect(songStacks(song, spellPitch)?.[0]?.stacks).toHaveLength(1);
});

// Every voice stack of the first part, each as its outline.
function voiceOutlines(song: ImportedSong): string[][] {
  return (songStacks(song, spellPitch)?.[0]?.stacks ?? []).map((stack) => outline(stack));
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

  expect(songStacks({ changes: [], parts: [drums] }, spellPitch)?.[0]?.stacks).toHaveLength(1);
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

  const stack = songStacks(song, spellPitch)?.[0]?.stacks[0];

  expect(stack === undefined ? [] : outline(stack).slice(0, 5)).toEqual([
    'logic.start Violin',
    '  music.set-tempo 90 1/4',
    '  music.set-meter 6 1/8',
    '  music.set-key D minor',
    '  music.set-instrument sound.violin',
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

test('a drum part plays its kit sounds for their lengths, with no instrument or key', () => {
  const kick = { ...note(36, '0', '1/16'), drum: 'kick' };
  const snare = { ...note(38, '1/4', '1/16'), drum: 'snare' };
  const changes: SongChange[] = [
    { at: time('0'), kind: 'key', key: { tonic: 'G', mode: 'major' } },
  ];
  const drums = part([kick, snare], { isDrums: true, instrument: '' });

  const stack = songStacks({ changes, parts: [drums] }, spellPitch)?.[0]?.stacks[0];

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

  expect(songStacks(song, spellPitch)?.[0]?.blockCount).toBe(4);
});

// Notes of one key that all sound at once, so each needs a voice, and each voice has every tempo change.
test('voices and tempo changes that would make over a million blocks make none', () => {
  const held = Array.from({ length: 250 }, (_note, index) => note(C4, `${index}/4`, '1000'));
  const changes = Array.from({ length: 900 }, (_change, index): SongChange => {
    return { at: time(`${index}/1`), kind: 'tempo', quartersPerMinute: 60 + index };
  });

  expect(songStacks({ changes, parts: [part(held)] }, spellPitch)).toHaveLength(1);
  expect(songStacks({ changes, parts: [part(held), part(held)] }, spellPitch)).toBeUndefined();
});

test('a part of 150,000 notes still becomes blocks', () => {
  const notes = Array.from({ length: 150_000 }, (_note, index) => note(C4, `${index}/4`, '1/4'));

  const [stack] = songStacks({ changes: [], parts: [part(notes)] }, spellPitch)?.[0]?.stacks ?? [];

  expect(stack?.inside?.do?.[0]?.inside?.do).toHaveLength(150_000);
});
