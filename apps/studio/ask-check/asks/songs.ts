import type { AskGroup } from '../ask-types';
import {
  hasBass,
  hasMeter,
  hasPartsTogether,
  hitsExactly,
  isInKey,
  isRealTune,
  lastsBars,
  playsAtTempo,
  playsChords,
  playsDrums,
  playsInstrument,
  playsInThree,
  playsNotes,
  playsNoDrums,
  playsNoNotes,
  playsTune,
  swings,
} from '../checks/music-checks';
import { writes } from '../checks/picture-checks';

/** New songs: whole bars, more than one part, and the key, speed or meter that was asked for. */
export const SONGS: AskGroup = {
  name: 'new songs',
  asks: [
    {
      words: 'make me a happy song with drums and bass',
      checks: [lastsBars(8), isRealTune, playsDrums(16), hasBass],
    },
    {
      words: 'can u make a sad piano peice in a minor, slow, abt 8 bars. no drums pls',
      checks: [lastsBars(8), isInKey('A', 'minor'), playsInstrument(/piano/), playsNoDrums],
    },
    {
      words: 'lofi beat to study to',
      checks: [lastsBars(8), playsDrums(24), hasPartsTogether],
    },
    {
      words: 'a waltz in G major for violin and cello',
      checks: [
        playsInThree,
        isInKey('G', 'major'),
        playsInstrument(/violin/),
        playsInstrument(/cello/),
        hasPartsTogether,
      ],
    },
    {
      words: '12 bar blues in E at 110 bpm, walking bass and a drum kit',
      checks: [lastsBars(12), playsAtTempo(110), playsDrums(24), hasBass],
    },
    {
      words: 'twinkle twinkle but the whole thing',
      checks: [
        playsTune('Twinkle Twinkle', [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0]),
        playsNotes(42),
      ],
    },
    {
      words: 'I need happy birthday for my little brother Omar, with his name in the lyrics',
      checks: [playsTune('Happy Birthday', [0, 0, 2, 0, 5, 4, 0, 0, 2, 0, 7, 5]), writes(/omar/i)],
    },
    {
      words: 'play exactly this: C4 D4 E4 C4 E4 C4 E4, D4 E4 F4 F4 E4 D4 F4. all quarter notes',
      checks: [
        playsTune('those notes', [0, 2, 4, 0, 4, 0, 4, 2, 4, 5, 5, 4, 2, 5]),
        playsNotes(14),
      ],
    },
    {
      words: 'Hazme una canción alegre con batería, en re mayor, a 130 de tempo',
      checks: [isRealTune, isInKey('D', 'major'), playsAtTempo(130), playsDrums(16)],
    },
    {
      words: 'एक छोटा सा गाना बनाओ जिसमें बांसुरी और ढोल दोनों साथ बजें',
      checks: [isRealTune, playsInstrument(/flute/), playsDrums(8), hasPartsTogether],
    },
    {
      words: 'اعمل لي لحنًا هادئًا على البيانو مع إيقاع بطيء، حوالي 60 نبضة في الدقيقة',
      checks: [isRealTune, playsAtTempo(60), playsInstrument(/piano/)],
    },
    {
      words: 'four chord pop song: C G Am F, chords + a melody on top + beat',
      checks: [playsChords(3, 4), lastsBars(8), playsDrums(16), isRealTune],
    },
    {
      words: 'boss fight music',
      checks: [lastsBars(8), isRealTune, playsDrums(16), hasPartsTogether],
    },
    {
      words: 'a round of frere jacques, 3 voices coming in one after the other',
      checks: [playsTune('Frère Jacques', [0, 2, 4, 0, 0, 2, 4, 0, 4, 5, 7], 3), hasPartsTogether],
    },
    {
      words:
        'I teach grade 2. just a steady beat 16 times with a clap, nothing else, so they can count',
      checks: [playsDrums(16, /clap/), playsNoNotes, hitsExactly(16)],
    },
    {
      words: 'smth jazzy for saxophone w/ swing, 5/4 if u can',
      checks: [playsInstrument(/saxophone/), hasMeter(/^5\//), swings],
    },
  ],
};
