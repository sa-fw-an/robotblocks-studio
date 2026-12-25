import { expect, test } from 'vitest';
import { readDesign, readDesigns } from '../read-designs';
import { timbreProject } from './start-timbre';

test('a timbre with nothing inside plays like a default oscillator block and envelope block', () => {
  expect(readDesign([])).toEqual({
    synth: { kind: 'oscillator', wave: 'triangle', partialCount: 6 },
    partials: [],
    envelope: { attack: 0.01, decay: 0.5, sustain: 0.6, release: 0.01 },
    filters: [],
    effects: [],
  });
});

test('oscillator sets the wave and how many partials sound', () => {
  const design = readDesign([
    { name: 'timbre.oscillator', slots: { type: 'square', partials: 3 } },
  ]);

  expect(design.synth).toEqual({ kind: 'oscillator', wave: 'square', partialCount: 3 });
});

test('am-synth sets the harmonicity', () => {
  const design = readDesign([{ name: 'timbre.am-synth', slots: { harmonicity: 2 } }]);

  expect(design.synth).toEqual({ kind: 'am', harmonicity: 2 });
});

test('fm-synth sets the modulation index and the harmonicity', () => {
  const slots = { modulation: 25, harmonicity: 2 };

  const design = readDesign([{ name: 'timbre.fm-synth', slots }]);

  expect(design.synth).toEqual({ kind: 'fm', modulationIndex: 25, harmonicity: 2 });
});

test('duo-synth sets the vibrato rate and intensity', () => {
  const design = readDesign([{ name: 'timbre.duo-synth', slots: { rate: 6, intensity: 40 } }]);

  expect(design.synth).toEqual({ kind: 'duo', vibrato: { rateHz: 6, depth: 40 } });
});

test('envelope counts 0 to 100: hundredths of a second, and a sustain level in percent', () => {
  const slots = { attack: 10, decay: 20, sustain: 80, release: 50 };

  const design = readDesign([{ name: 'timbre.envelope', slots }]);

  expect(design.envelope).toEqual({ attack: 0.1, decay: 0.2, sustain: 0.8, release: 0.5 });
});

test('each filter block adds a filter, in order', () => {
  const design = readDesign([
    { name: 'timbre.filter', slots: { type: 'lowpass', rolloff: -24, frequency: 1000 } },
    { name: 'timbre.filter', slots: { type: 'notch', rolloff: -48, frequency: 60 } },
  ]);

  expect(design.filters).toEqual([
    { kind: 'lowpass', rolloff: -24, hz: 1000 },
    { kind: 'notch', rolloff: -48, hz: 60 },
  ]);
});

test('each partial block weighs the next harmonic, the note itself first', () => {
  const design = readDesign([
    { name: 'timbre.partial', slots: { weight: 1 } },
    { name: 'timbre.partial', slots: { weight: 0.5 } },
    { name: 'timbre.partial', slots: { weight: 0.25 } },
  ]);

  expect(design.partials).toEqual([1, 0.5, 0.25]);
});

test('when a timbre holds two synth blocks, the last one counts', () => {
  const design = readDesign([
    { name: 'timbre.fm-synth', slots: { modulation: 5 } },
    { name: 'timbre.am-synth', slots: { harmonicity: 3 } },
  ]);

  expect(design.synth).toEqual({ kind: 'am', harmonicity: 3 });
});

test('a slot holding a plugged block that gave nothing reads as the block default', () => {
  const design = readDesign([{ name: 'timbre.fm-synth', slots: { modulation: { block: 'b9' } } }]);

  expect(design.synth).toEqual({ kind: 'fm', modulationIndex: 10, harmonicity: 1 });
});

test('a timbre block names its instrument as the instrument slot reads typed text', () => {
  const project = timbreProject('My Bell', [{ name: 'timbre.fm-synth', slots: { modulation: 5 } }]);

  const [named] = readDesigns(project, new Map());

  expect(named?.instrument).toBe('timbre.my-bell');
  expect(named?.design.synth).toEqual({ kind: 'fm', modulationIndex: 5, harmonicity: 1 });
});

test('a plugged slot reads as what its block gave', () => {
  const fm = { name: 'timbre.fm-synth', slots: { modulation: { block: 'b9' } } };

  const [named] = readDesigns(timbreProject('bell', [fm]), new Map([['b9', 4]]));

  expect(named?.design.synth).toMatchObject({ modulationIndex: 4 });
});

test('effect blocks inside a timbre add their effects to every note, in order', () => {
  const design = readDesign([
    { name: 'music.distortion', slots: { amount: 30 } },
    { name: 'music.tremolo', slots: { rate: 8, depth: 40 } },
    { name: 'music.chorus', slots: { rate: 2, delay: 4, depth: 70 } },
    { name: 'music.phaser', slots: { rate: 5, octaves: 3, base: 100 } },
  ]);

  expect(design.effects).toEqual([
    { kind: 'distortion', amount: 30 },
    { kind: 'tremolo', rateHz: 8, depth: 40 },
    { kind: 'chorus', rateHz: 2, delayMs: 4, depth: 70 },
    { kind: 'phaser', rateHz: 5, octaves: 3, baseHz: 100 },
  ]);
});

test('a vibrato block gives the timbre a vibrato, its rate 1/16 wobbling 16 times a second', () => {
  const design = readDesign([{ name: 'music.vibrato', slots: { intensity: 10, rate: '1/16' } }]);

  expect(design.vibrato).toEqual({ depth: 10, rateHz: 16 });
});

test('an effect slot with no saved value reads as the value the Effects part starts it at', () => {
  const design = readDesign([{ name: 'music.chorus' }, { name: 'music.vibrato' }]);

  expect(design.effects).toEqual([{ kind: 'chorus', rateHz: 2, delayMs: 4, depth: 70 }]);
  expect(design.vibrato).toEqual({ depth: 5, rateHz: 16 });
});
