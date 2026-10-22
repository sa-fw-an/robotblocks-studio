import { expect, test } from 'vitest';
import main from '../main';

// Step 4's Rhythm, Ornament and Tone blocks from 11 §5.5. The synth design blocks wait for the Timbre tool.
const RHYTHM_ORNAMENT_TONE = [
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

test('The rest of music meets the same rule in Step 4: the Rhythm, Ornament and Tone blocks exist', () => {
  const names = (main.blocks ?? []).map((block) => block.name);

  expect(names).toEqual(expect.arrayContaining(RHYTHM_ORNAMENT_TONE));
});
