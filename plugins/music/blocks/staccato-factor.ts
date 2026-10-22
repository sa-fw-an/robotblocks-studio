import { defineBlock, divideFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';

export default defineBlock({
  name: 'staccato-factor',
  palette: 'ornament',
  shape: 'value',
  gives: 'number',
  belongsInside: ['music.staccato', 'music.slur'],
  // As in v3: 1 over the staccato length (32 for 1/32), minus that inside a slur, or 0 outside both.
  run(ctx) {
    const articulation = ctx.memory(musicMemory).articulation;
    if (articulation === null) return 0;
    const perWholeNote = divideFractions(makeFraction(1, 1), articulation.length);
    if (articulation.kind === 'staccato') return perWholeNote;
    return multiplyFractions(perWholeNote, makeFraction(-1, 1));
  },
});
