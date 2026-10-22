import type { Project, ProjectBlock } from '@rbs/plugin-api';
import type { ScoreKey } from './services';
import { readPitchName } from './spell-pitch';

// How many fifths above C each letter is, and how far each mode's signature sits from its major (v3 abc.js TONIC_FIFTHS, ABC_MODES).
const LETTER_FIFTHS: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
const MODE_FIFTHS: Record<string, number> = {
  major: 0,
  ionian: 0,
  lydian: 1,
  mixolydian: -1,
  dorian: -2,
  minor: -3,
  aeolian: -3,
  phrygian: -4,
  locrian: -5,
};
const FIFTHS_PER_SHARP = 7;
const MOST_SIGNS = 7;
const MINOR_FIFTHS = -3;

/** The key signature of a key, like `Bb` and `major`. A mode sheet music has no name for takes the signature of its major or minor key. */
export function keySignature(tonicName: string, mode: string): ScoreKey {
  const tonic = readPitchName(`${tonicName} 4`) ?? { step: 'C', alter: 0, octave: 4 };
  const modeFifths = MODE_FIFTHS[mode] ?? (mode.includes('minor') ? MINOR_FIFTHS : 0);
  const fifths = (LETTER_FIFTHS[tonic.step] ?? 0) + FIFTHS_PER_SHARP * tonic.alter + modeFifths;
  return {
    tonic: { step: tonic.step, alter: tonic.alter },
    mode,
    fifths: Math.abs(fifths) > MOST_SIGNS ? 0 : fifths,
  };
}

// Mouths first, then the block below, so blocks are met in the order they run.
function blocksInRunOrder(project: Project, top: string): ProjectBlock[] {
  const found: ProjectBlock[] = [];
  const waiting = [top];
  while (waiting.length > 0) {
    const block = project.blocks[waiting.shift() ?? ''];
    if (block === undefined) continue;
    found.push(block);
    waiting.unshift(
      ...Object.values(block.inside ?? {}),
      ...(block.next === undefined ? [] : [block.next]),
    );
  }
  return found;
}

// The project's key settings, which a thread uses until a `set-key` block runs (11 §5.5).
function settingsKey(project: Project): ScoreKey {
  const settings = project.settings.music ?? {};
  const key = typeof settings.key === 'string' ? settings.key : 'C';
  const mode = typeof settings.mode === 'string' ? settings.mode : 'major';
  return keySignature(key, mode);
}

/** The key of a stack: its first `music.set-key` block with typed key and mode, else the project's key settings. */
export function keyOfStack(project: Project, top: string): ScoreKey {
  const setKey = blocksInRunOrder(project, top).find((block) => block.name === 'music.set-key');
  const key = setKey?.slots?.key;
  const mode = setKey?.slots?.mode;
  if (typeof key === 'string' && typeof mode === 'string') return keySignature(key, mode);
  return settingsKey(project);
}
