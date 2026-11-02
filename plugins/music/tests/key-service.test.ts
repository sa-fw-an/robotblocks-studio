import { expect, test } from 'vitest';
import { makeKeyService } from '../key-service';
import { makeFakeApi } from './fake-api';

function namesOf(pitches: { name: string; octave: number }[]): string[] {
  return pitches.map((pitch) => `${pitch.name} ${String(pitch.octave)}`);
}

test('a project that never set its key gives C major from do 4 up to do 5', () => {
  const { api } = makeFakeApi();

  expect(namesOf(makeKeyService(api).scaleNotes(8))).toEqual([
    'do 4',
    're 4',
    'mi 4',
    'fa 4',
    'sol 4',
    'la 4',
    'ti 4',
    'do 5',
  ]);
});

test('G major names its seventh note fa sharp', () => {
  const { api } = makeFakeApi({ settings: { key: 'G', mode: 'major' } });

  expect(namesOf(makeKeyService(api).scaleNotes(8))).toEqual([
    'sol 4',
    'la 4',
    'ti 4',
    'do 5',
    're 5',
    'mi 5',
    'fa# 5',
    'sol 5',
  ]);
});

test('D minor names its sixth note ti flat', () => {
  const { api } = makeFakeApi({ settings: { key: 'D', mode: 'minor' } });

  expect(namesOf(makeKeyService(api).scaleNotes(8))[5]).toBe('tib 4');
});

test('a five-note mode goes on past its octave to give as many notes as asked', () => {
  const { api } = makeFakeApi({ settings: { key: 'C', mode: 'major-pentatonic' } });

  expect(namesOf(makeKeyService(api).scaleNotes(7))).toEqual([
    'do 4',
    're 4',
    'mi 4',
    'sol 4',
    'la 4',
    'do 5',
    're 5',
  ]);
});
