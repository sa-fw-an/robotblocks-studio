import { defineBlock, makeFraction } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { startNote } from '../play-note';
import { withinOctave } from '../scales';

// Semitones above the first pitch, in order, each once: C4, D4, E4 and C5 make 0, 2, 4.
function offsetsFrom(semitones: readonly number[]): number[] {
  const first = semitones[0] ?? 0;
  const offsets = new Set(semitones.map((semitone) => withinOctave(semitone - first)));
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
    thread.building = startNote(thread, makeFraction(0, 1));
    thread.definingMode = collected;
    const signal = yield* ctx.runMouth('do');
    thread.building = outer.building;
    thread.definingMode = outer.definingMode;
    if (collected.length > 0) thread.modes = { ...thread.modes, [name]: offsetsFrom(collected) };
    return signal;
  },
});
