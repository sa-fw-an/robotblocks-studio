import { defineBlock, divideFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'slur-factor',
  palette: 'ornament',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.staccato', 'music.slur'],
  // As in v3: 1 over the slur length (16 for 1/16), minus that inside a staccato, or 0 outside both.
  run(ctx) {
    const articulation = ctx.memory(musicMemory).articulation;
    if (articulation === null) return 0;
    const perWholeNote = divideFractions(makeFraction(1, 1), articulation.length);
    if (articulation.kind === 'slur') return perWholeNote;
    return multiplyFractions(perWholeNote, makeFraction(-1, 1));
  },
});
