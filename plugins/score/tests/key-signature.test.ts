import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { keyOfStack, keySignature } from '../key-signature';

test('a key signature counts sharps up and flats down', () => {
  expect(keySignature('Bb', 'major').fifths).toBe(-2);
  expect(keySignature('F#', 'major').fifths).toBe(6);
  expect(keySignature('A', 'minor').fifths).toBe(0);
  expect(keySignature('D', 'dorian').fifths).toBe(0);
});

test('a mode sheet music has no name for takes the signature of its minor or major key', () => {
  expect(keySignature('D', 'harmonic-minor').fifths).toBe(-1);
  expect(keySignature('C', 'chromatic').fifths).toBe(0);
});

function projectWith(blocks: Project['blocks'], settings: Project['settings'] = {}): Project {
  return {
    format: 1,
    id: 'p',
    title: 'Keys',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings,
    pluginData: {},
    assets: [],
    stacks: [{ top: 's', x: 0, y: 0 }],
    blocks,
  };
}

test('a stack takes the key of its first set-key block, even one inside a mouth', () => {
  const project = projectWith({
    s: { name: 'logic.start', inside: { do: 'r' } },
    r: { name: 'logic.repeat', inside: { do: 'k1' }, next: 'k2' },
    k1: { name: 'music.set-key', slots: { key: 'Eb', mode: 'major' } },
    k2: { name: 'music.set-key', slots: { key: 'G', mode: 'major' } },
  });

  expect(keyOfStack(project, 's').fifths).toBe(-3);
});

test('a stack with no set-key block takes the project key settings', () => {
  const project = projectWith(
    { s: { name: 'logic.start' } },
    { music: { key: 'E', mode: 'minor' } },
  );

  expect(keyOfStack(project, 's')).toEqual({
    tonic: { step: 'E', alter: 0 },
    mode: 'minor',
    fifths: 1,
  });
});
