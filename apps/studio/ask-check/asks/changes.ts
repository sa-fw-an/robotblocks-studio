import type { AskGroup } from '../ask-types';
import { keepsDrums, keepsPicture, keepsTune } from '../checks/change-checks';
import {
  hasBass,
  hasNote,
  isInKey,
  playsAtTempo,
  playsDrums,
  playsInstrument,
  playsNoDrums,
  playsNotes,
} from '../checks/music-checks';
import { drawsCircles, drawsColors, drawsPolygons, writes } from '../checks/picture-checks';
import { TUNE, TUNE_AND_DRUMS, TUNE_AND_SQUARE } from './open-projects';

/** Changes to a project someone made, which must keep the rest of it. */
export const CHANGES: AskGroup = {
  name: 'changes',
  asks: [
    { words: 'faster', open: TUNE_AND_DRUMS, checks: [keepsTune('faster'), keepsDrums] },
    {
      words: 'its too fast for my students, slow it down a bit',
      example: 'twinkle-twinkle.json',
      checks: [keepsTune('slower')],
    },
    {
      words: 'remove the drums',
      open: TUNE_AND_DRUMS,
      checks: [playsNoDrums, keepsTune('same speed')],
    },
    { words: 'add a bass line', open: TUNE, checks: [hasBass, keepsTune('same speed')] },
    {
      words: 'add drums pls and make it 120',
      open: TUNE,
      checks: [playsDrums(8), playsAtTempo(120), keepsTune()],
    },
    {
      words: 'transpose everything up a whole step',
      example: 'hot-cross-buns.json',
      checks: [keepsTune('any speed', 2)],
    },
    {
      words: 'an octave higher and on flute',
      open: TUNE,
      checks: [keepsTune('any speed', 12), playsInstrument(/flute/)],
    },
    {
      words: 'change the instrument to guitar',
      example: 'twinkle-twinkle.json',
      checks: [playsInstrument(/guitar/), keepsTune('same speed')],
    },
    {
      words: 'the square should be blue not red. dont touch the music',
      open: TUNE_AND_SQUARE,
      checks: [drawsPolygons(4, 1, 'blue'), keepsPicture, keepsTune('same speed')],
    },
    { words: 'repeat the tune twice', open: TUNE, checks: [playsNotes(32, 32), keepsTune()] },
    {
      words: 'quita el piano y pon un violín, y añade un círculo verde',
      open: TUNE,
      checks: [playsInstrument(/violin/), keepsTune(), drawsCircles(1), drawsColors('green')],
    },
    {
      words: 'धुन को थोड़ा धीमा करो, बाकी सब वैसा ही रहे',
      open: TUNE_AND_DRUMS,
      checks: [keepsTune('slower'), keepsDrums],
    },
    {
      words: 'make it minor',
      open: TUNE,
      checks: [isInKey('C', 'minor'), hasNote('Eb'), playsNotes(16)],
    },
    {
      words: 'put lyrics on it: "one two three four, now we learn a little more"',
      open: TUNE,
      checks: [writes(/one.*two.*three.*four.*learn.*little.*more/i), keepsTune()],
    },
    {
      words: 'draw a triangle next to the square',
      open: TUNE_AND_SQUARE,
      checks: [drawsPolygons(3), keepsPicture, keepsTune('same speed')],
    },
    {
      words: 'take out the third voice (the snare one), keep the others, its a round',
      example: 'frere-jacques.json',
      checks: [playsNoDrums, keepsTune('same speed')],
    },
  ],
};
