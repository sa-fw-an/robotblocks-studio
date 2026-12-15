import { expect, test } from 'vitest';
import type { ImportedNote } from '../services';
import { C4, E4, G4, note, part, playedBlocks } from './song-outline';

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

test('accented notes play inside an accent, and notes under a hairpin inside its crescendo', () => {
  const growing: ImportedNote[] = [note(C4, '0', '1/4'), note(E4, '1/4', '1/4')].map((each) => ({
    ...each,
    hairpin: 'crescendo',
  }));
  const accented: ImportedNote = {
    ...note(G4, '1/2', '1/4'),
    hairpin: 'decrescendo',
    isAccented: true,
  };
  const song = { changes: [], parts: [part([...growing, accented])] };

  expect(playedBlocks(song).filter((line) => !line.includes('music.pitch'))).toEqual([
    'music.crescendo 5',
    '  music.note 1/4',
    '  music.note 1/4',
    'music.decrescendo 5',
    '  music.accent',
    '    music.note 1/4',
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

test('an accent inside a crescendo stays inside the one crescendo, so the volume keeps growing', () => {
  const keys = [C4, E4, G4, C4 + 12];
  const growing: ImportedNote[] = keys.map((key, index) => ({
    ...note(key, `${String(index)}/4`, '1/4'),
    hairpin: 'crescendo',
    isAccented: index === 2,
  }));
  const song = { changes: [], parts: [part(growing)] };

  expect(playedBlocks(song).filter((line) => !line.includes('music.pitch'))).toEqual([
    'music.crescendo 5',
    '  music.note 1/4',
    '  music.note 1/4',
    '  music.accent',
    '    music.note 1/4',
    '  music.note 1/4',
  ]);
});
