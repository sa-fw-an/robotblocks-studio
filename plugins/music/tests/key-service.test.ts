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

test('the notes of a scale are spelled in its key: G major has fa sharp, D minor ti flat', () => {
  const inG = makeFakeApi({ settings: { key: 'G', mode: 'major' } });
  const inDMinor = makeFakeApi({ settings: { key: 'D', mode: 'minor' } });

  expect(namesOf(makeKeyService(inG.api).scaleNotes(8)).slice(5)).toEqual([
    'mi 5',
    'fa# 5',
    'sol 5',
  ]);
  expect(namesOf(makeKeyService(inDMinor.api).scaleNotes(8))[5]).toBe('tib 4');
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

test('a pitch is spelled as its key writes it, in the octave of its letter', () => {
  const { api } = makeFakeApi();
  const spelled = (semitone: number, tonic: string, mode = 'major') =>
    namesOf([makeKeyService(api).spellPitch(semitone, { tonic, mode })])[0];

  expect(spelled(C4 + 1, 'C')).toBe('do# 4');
  expect(spelled(B4 - 1, 'F')).toBe('tib 4');
  expect(spelled(F4, 'F#')).toBe('mi# 4');
  expect(spelled(B4, 'Gb')).toBe('dob 5');
  // The raised seventh, not re flat.
  expect(spelled(C_SHARP_5, 'D', 'minor')).toBe('do# 5');
});

test('a pitch for a tool is spelled in letters as the project key writes it', () => {
  const inF = makeFakeApi({ settings: { key: 'F', mode: 'major' } });
  const inDMinor = makeFakeApi({ settings: { key: 'D', mode: 'minor', 'movable-do': true } });

  expect(makeKeyService(inF.api).spellInProjectKey(B4 - 1)).toEqual({ name: 'Bb', octave: 4 });
  expect(makeKeyService(inDMinor.api).spellInProjectKey(C_SHARP_5)).toEqual({
    name: 'C#',
    octave: 5,
  });
});

test('a pitch for a tool plays the same semitone with movable do on', () => {
  const settings = { key: 'F', mode: 'major', 'movable-do': true };
  const { api } = makeFakeApi({ settings });

  const pitch = makeKeyService(api).spellInProjectKey(B4 - 1);

  expect(semitoneOf(pitch, defaultTuning(settingsOfApi(api)))).toBe(B4 - 1);
});

test('a tool shows B flat in F major as the pitch-names setting says, in solfège when none is saved', () => {
  const shownWith = (settings: Record<string, string>) => {
    const { api } = makeFakeApi({ settings: { key: 'F', mode: 'major', ...settings } });
    return makeKeyService(api).pitchWordsInProjectKey(B4 - 1);
  };

  expect(shownWith({})).toBe('ti♭ 4');
  expect(shownWith({ 'pitch-names': 'letters' })).toBe('B♭ 4');
  expect(shownWith({ 'pitch-names': 'east-indian' })).toBe('ni♭ 4');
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
