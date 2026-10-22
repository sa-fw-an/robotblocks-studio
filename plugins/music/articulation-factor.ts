import { defineBlock, divideFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Articulation } from './memory';
import musicMemory from './memory';

// v3 keeps a staccato as 1 over its length and a slur as minus that, on one list (v3 OrnamentBlocks.js).
/** A value block giving 1 over the length of the staccato or slur around it: less than 0 inside the other kind, 0 outside both. */
export function articulationFactorBlock(name: string, kind: Articulation['kind']) {
  return defineBlock({
    name,
    palette: 'ornament',
    shape: 'value',
    gives: 'number',
    belongsInside: ['music.staccato', 'music.slur'],
    run(ctx) {
      const articulation = ctx.memory(musicMemory).articulation;
      if (articulation === null) return 0;
      const perWholeNote = divideFractions(makeFraction(1, 1), articulation.length);
      if (articulation.kind === kind) return perWholeNote;
      return multiplyFractions(perWholeNote, makeFraction(-1, 1));
    },
  });
}
