import type { BlockId } from '@rbs/plugin-api';
import type { Spot } from '../spots';
import type { BlockPlace } from './block-places';
import { describeHolder, nameBlock } from './block-words';
import type { Reading } from './block-words';
import { fillWords } from '../window/language-files';

// Adds where the spot's block sits, so "after forward 100" becomes "after forward 100, inside repeat 4".
function withHolder(reading: Reading, words: string, place: BlockPlace | undefined): string {
  if (place?.holder === undefined) return words;
  return `${words}, ${describeHolder(reading, place.holder)}`;
}

/** Says where moving blocks will drop, like "after forward 100, inside repeat 4" (08 §13.3). */
export function describeSpot(
  reading: Reading,
  places: ReadonlyMap<BlockId, BlockPlace>,
  spot: Spot,
): string {
  const { findText } = reading;
  switch (spot.kind) {
    case 'next': {
      const block = nameBlock(reading, spot.block);
      const words = fillWords(findText('access.spots.next'), { block });
      return withHolder(reading, words, places.get(spot.block));
    }
    case 'mouth': {
      const words = describeHolder(reading, { block: spot.block, mouth: spot.mouth });
      return withHolder(reading, words, places.get(spot.block));
    }
    case 'slot':
      return describeHolder(reading, { block: spot.block, slot: spot.slot });
    case 'aboveStack': {
      const block = nameBlock(reading, spot.top);
      return fillWords(findText('access.spots.aboveStack'), { block });
    }
    case 'newStack':
      return findText('access.spots.newStack');
  }
}
