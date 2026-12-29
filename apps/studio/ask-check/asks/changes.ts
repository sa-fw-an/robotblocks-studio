import type { AskGroup } from '../ask-types';
import {
  addsBass,
  changesSpeed,
  keepsDrums,
  keepsPicture,
  keepsSpeed,
  keepsTune,
  playsAgain,
} from '../checks/change-checks';
import {
  hasNote,
  isInKey,
  playsDrums,
  playsInstrument,
  playsNoDrums,
  playsAtTempo,
  playsNotes,
} from '../checks/music-checks';
import { drawsColors, drawsPolygons, drawsCircles, writes } from '../checks/picture-checks';
import { TUNE, TUNE_AND_DRUMS, TUNE_AND_SQUARE } from './open-projects';

/** Changes to a project someone made, which must keep the rest of it. */
export const CHANGES: AskGroup = {
  name: 'changes',
  asks: [
    {
      words: 'faster',
      open: { code: TUNE_AND_DRUMS },
      checks: [changesSpeed('faster'), keepsTune(), keepsDrums],
    },
    {
      words: 'its too fast for my students, slow it down a bit',
      open: { example: 'twinkle-twinkle.json' },
      checks: [changesSpeed('slower'), keepsTune()],
    },
    {
      words: 'remove the drums',
      open: { code: TUNE_AND_DRUMS },
      checks: [playsNoDrums, keepsTune(), keepsSpeed],
    },
    {
      words: 'add a bass line',
      open: { code: TUNE },
      checks: [addsBass, keepsTune(), keepsSpeed],
    },
    {
      words: 'add drums pls and make it 120',
      open: { code: TUNE },
      checks: [playsDrums(8), playsAtTempo(120), keepsTune()],
    },
    {
      words: 'transpose everything up a whole step',
      open: { example: 'hot-cross-buns.json' },
      checks: [keepsTune(2)],
    },
    {
      words: 'an octave higher and on flute',
      open: { code: TUNE },
      checks: [keepsTune(12), playsInstrument(/flute/)],
    },
    {
      words: 'change the instrument to guitar',
      open: { example: 'twinkle-twinkle.json' },
      checks: [playsInstrument(/guitar/), keepsTune(), keepsSpeed],
    },
    {
      words: 'the square should be blue not red. dont touch the music',
      open: { code: TUNE_AND_SQUARE },
      checks: [
        drawsColors('blue'),
        drawsPolygons(4, 1, 'blue'),
        keepsPicture,
        keepsTune(),
        keepsSpeed,
      ],
    },
    {
      words: 'repeat the tune twice',
      open: { code: TUNE },
      checks: [playsAgain(2), keepsTune()],
    },
    {
      words: 'quita el piano y pon un violín, y añade un círculo verde',
      open: { code: TUNE },
      checks: [playsInstrument(/violin/), keepsTune(), drawsCircles(1), drawsColors('green')],
    },
    {
      words: 'धुन को थोड़ा धीमा करो, बाकी सब वैसा ही रहे',
      open: { code: TUNE_AND_DRUMS },
      checks: [changesSpeed('slower'), keepsTune(), keepsDrums],
    },
    {
      words: 'make it minor',
      open: { code: TUNE },
      checks: [isInKey('C', 'minor'), hasNote('Eb'), playsNotes(16)],
    },
    {
      words: 'put lyrics on it: "one two three four, now we learn a little more"',
      open: { code: TUNE },
      checks: [writes(/one.*two.*three.*four.*learn.*little.*more/i), keepsTune()],
    },
    {
      words: 'draw a triangle next to the square',
      open: { code: TUNE_AND_SQUARE },
      checks: [drawsPolygons(3), keepsPicture, keepsTune(), keepsSpeed],
    },
    {
      words: 'take out the third voice (the snare one), keep the others, its a round',
      open: { example: 'frere-jacques.json' },
      checks: [playsNoDrums, keepsTune(), keepsSpeed],
    },
  ],
};
