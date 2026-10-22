import { defineBlock, makeFraction } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { emptyNote } from '../play-note';
import { withinOctave } from '../scales';

// As v3 does, each pitch counts as its pitch number within the octave, so D4 is 2; 0 is added if missing, and each counts once.
function offsetsFrom(semitones: readonly number[], pitchNumberZero: number): number[] {
  const offsets = new Set([
    0,
    ...semitones.map((semitone) => withinOctave(semitone - pitchNumberZero)),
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
  *run(ctx, { name }) {
    const thread = ctx.memory(musicMemory);
    const outer = { building: thread.building, definingMode: thread.definingMode };
    const collected: number[] = [];
    thread.building = emptyNote(makeFraction(0, 1));
    thread.definingMode = collected;
    const signal = yield* ctx.runMouth('do');
    thread.building = outer.building;
    thread.definingMode = outer.definingMode;
    if (collected.length > 0)
      thread.modes = { ...thread.modes, [name]: offsetsFrom(collected, thread.pitchNumberZero) };
    return signal;
  },
});
