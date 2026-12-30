import { expect, test } from 'vitest';
import { makeKeyService } from '../key-service';
import { semitoneOf } from '../pitch-hertz';
import { settingsOfApi } from '../player';
import { defaultTuning } from '../thread-state';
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

test('with movable do on, F major still names its notes in fixed do, as tools hear them', () => {
  const { api } = makeFakeApi({ settings: { key: 'F', mode: 'major', 'movable-do': true } });

  expect(namesOf(makeKeyService(api).scaleNotes(4))).toEqual(['fa 4', 'sol 4', 'la 4', 'tib 4']);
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

// Semitones above C0 of some pitches, so the tests read like music: C4 is 48.
const C4 = 48;
const F4 = 53;
const B4 = 59;
const C_SHARP_5 = 61;

test('a pitch in a flat key is spelled with a flat: B♭ in F major is ti flat', () => {
  const { api } = makeFakeApi();

  expect(makeKeyService(api).spellPitch(B4 - 1, { tonic: 'F', mode: 'major' })).toEqual({
    name: 'tib',
    octave: 4,
  });
});

test('F sharp major spells F as mi sharp, in the octave of its letter', () => {
  const { api } = makeFakeApi();

  expect(makeKeyService(api).spellPitch(F4, { tonic: 'F#', mode: 'major' })).toEqual({
    name: 'mi#',
    octave: 4,
  });
});

test('G flat major spells B as do flat, so its octave is one above B', () => {
  const { api } = makeFakeApi();

  expect(makeKeyService(api).spellPitch(B4, { tonic: 'Gb', mode: 'major' })).toEqual({
    name: 'dob',
    octave: 5,
  });
});

test('D minor spells its leading note as do sharp, the raised seventh, not re flat', () => {
  const { api } = makeFakeApi();

  expect(makeKeyService(api).spellPitch(C_SHARP_5, { tonic: 'D', mode: 'minor' })).toEqual({
    name: 'do#',
    octave: 5,
  });
});

test('C major spells a pitch outside its scale with a sharp', () => {
  const { api } = makeFakeApi();

  expect(makeKeyService(api).spellPitch(C4 + 1, { tonic: 'C', mode: 'major' })).toEqual({
    name: 'do#',
    octave: 4,
  });
});

test('a pitch for a tool in F major is spelled in letters with a flat: B flat, not A sharp', () => {
  const { api } = makeFakeApi({ settings: { key: 'F', mode: 'major' } });

  expect(makeKeyService(api).spellInProjectKey(B4 - 1)).toEqual({ name: 'Bb', octave: 4 });
});

test('a pitch for a tool plays the same semitone with movable do on', () => {
  const settings = { key: 'F', mode: 'major', 'movable-do': true };
  const { api } = makeFakeApi({ settings });

  const pitch = makeKeyService(api).spellInProjectKey(B4 - 1);

  expect(semitoneOf(pitch, defaultTuning(settingsOfApi(api)))).toBe(B4 - 1);
});

test('a pitch for a tool in D minor spells the leading note C sharp', () => {
  const { api } = makeFakeApi({ settings: { key: 'D', mode: 'minor', 'movable-do': true } });

  expect(makeKeyService(api).spellInProjectKey(C_SHARP_5)).toEqual({ name: 'C#', octave: 5 });
});

test('a tool shows B flat in F major as ti flat with the default solfège names', () => {
  const { api } = makeFakeApi({ settings: { key: 'F', mode: 'major' } });

  expect(makeKeyService(api).pitchWordsInProjectKey(B4 - 1)).toBe('ti♭ 4');
});

test('a tool shows B flat in F major in letters or East Indian names, as the pitch-names setting says', () => {
  const letters = makeFakeApi({ settings: { key: 'F', mode: 'major', 'pitch-names': 'letters' } });
  const eastIndian = makeFakeApi({
    settings: { key: 'F', mode: 'major', 'pitch-names': 'east-indian' },
  });

  expect(makeKeyService(letters.api).pitchWordsInProjectKey(B4 - 1)).toBe('B♭ 4');
  expect(makeKeyService(eastIndian.api).pitchWordsInProjectKey(B4 - 1)).toBe('ni♭ 4');
});

test('a tool shows the black key above F as F sharp in G major', () => {
  const { api } = makeFakeApi({ settings: { key: 'G', mode: 'major', 'pitch-names': 'letters' } });

  expect(makeKeyService(api).pitchWordsInProjectKey(F4 + 1)).toBe('F♯ 4');
});

test('an open tool hears each project change, and the spelling text follows the key', () => {
  const settings = { key: 'C', mode: 'major', 'pitch-names': 'letters' };
  const { api } = makeFakeApi({ settings });
  const programChanged: (() => void)[] = [];
  api.messages.on = (name, listener) => {
    if (name === 'program.changed') {
      programChanged.push(() => {
        listener({ name, data: {} });
      });
    }
    return () => undefined;
  };
  const service = makeKeyService(api);
  const heard: string[] = [];
  service.listenToKeyChanges(() => heard.push(service.spellingNow()));

  settings.key = 'F';
  programChanged.forEach((tell) => {
    tell();
  });

  expect(heard).toHaveLength(1);
  expect(heard[0]).toContain('B♭ 4');
});

test('the spelling text is worked out again only when the project changes', () => {
  const settings = { key: 'C', mode: 'major', 'pitch-names': 'letters' };
  const { api } = makeFakeApi({ settings });
  const service = makeKeyService(api);
  const inC = service.spellingNow();

  settings.key = 'F';
  const sameProject = service.spellingNow();
  const project = { ...api.program.read() };
  api.program.read = () => project;

  expect(sameProject).toBe(inC);
  expect(service.spellingNow()).toContain('B♭ 4');
});
