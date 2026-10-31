import { defineBlock, makeFraction } from '@rbs/plugin-api';
import { edoStepsPerOctave } from '../edo-steps';
import musicMemory from '../memory';
import { tuningForBlock } from '../pitch-for-blocks';
import { emptyNote } from '../play-note';
import { SEMITONES_PER_OCTAVE, withinSteps } from '../scales';

// Each pitch counts as its pitch number within the octave, so D4 is 2; 0 is added if missing, and each counts once.
function offsetsFrom(pitchNumbers: readonly number[], stepsPerOctave: number): number[] {
  const offsets = new Set([
    0,
    ...pitchNumbers.map((number) => withinSteps(number, stepsPerOctave)),
  ]);
  return [...offsets].sort((left, right) => left - right);
}

export default defineBlock({
  name: 'define-mode',
  palette: 'intervals',
  shape: 'holder',
  slots: { name: { type: 'text', default: 'custom', rules: { notEmpty: true } } },
  mouths: ['do'],
  // The pitches inside are collected, not played. `set-key` can then use the mode by its name.
  // In a temperament like `equal-19` the mode counts its steps, so pitch numbers 0 to 18 make 19 notes.
  *run(ctx, { name }) {
    const thread = ctx.memory(musicMemory);
    const outer = { building: thread.building, definingMode: thread.definingMode };
    const collected: number[] = [];
    thread.building = emptyNote(makeFraction(0, 1), ctx.block);
    thread.definingMode = collected;
    const signal = yield* ctx.runMouth('do');
    thread.building = outer.building;
    thread.definingMode = outer.definingMode;
    if (collected.length === 0) return signal;
    const stepsPerOctave =
      edoStepsPerOctave(tuningForBlock(ctx).temperament) ?? SEMITONES_PER_OCTAVE;
    const mode = { offsets: offsetsFrom(collected, stepsPerOctave), stepsPerOctave };
    thread.modes = { ...thread.modes, [name]: mode };
    return signal;
  },
});
