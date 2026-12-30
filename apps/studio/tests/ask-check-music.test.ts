import { notes, start, TUNE, TUNE_AND_DRUMS, TUNE_STEPS } from '../ask-check/asks/open-projects';
import { keepsDrums, keepsTune } from '../ask-check/checks/change-checks';
import {
  getsLouder,
  hasBass,
  hasMeter,
  hasNote,
  hasPartsTogether,
  isInKey,
  isRealTune,
  lastsBars,
  playsArpeggios,
  playsAtTempo,
  playsChords,
  playsDrums,
  playsInstrument,
  playsInThree,
  playsNotes,
  playsTriplets,
  playsTune,
  playsTwoTunings,
  repeatsSofter,
  swings,
} from '../ask-check/checks/music-checks';
import { song, testChecks, tune } from './ask-check-base';

const inside = (call: string, body: string) => `await mouse.${call}, async () => {\n${body}\n});\n`;
const drum = (name: string) => inside("playNote('1/4'", `await mouse.playDrum('${name}');`);
// Notes that start together, like `C4 E4 G4`.
const chord = (pitches: string) =>
  inside(
    "playNote('1/2'",
    (notes(pitches).match(/await mouse\.playPitch\(.*?\);/g) ?? []).join(''),
  );
const tuned = (name: string) =>
  `await mouse.setTemperament('${name}', { name: 'C', octave: 4 });\n${notes('C4 G4')}\n`;
const atVolumes = (volumes: number[]) =>
  song(volumes.map((volume) => inside(`setVolume(${volume}`, notes('C4'))).join(''));

const SCALE = 'C4 D4 E4 F4 G4 A4 B4 C5';
const STEPS = notes(SCALE);
const LOW_NOTES = notes('C3:1/2 G2:1/2 F2:1/2 G2:1/2 C3:1/2 F2:1/2 G2:1/2 C3:1/2');
const [FASTER, SLOWER] = [TUNE.replace('90', '120'), TUNE.replace('90', '70')];
const TUNE_NOTES = TUNE.match(/await mouse\.playNote.*/g)?.join('\n') ?? '';
const SHORTER = start(1, inside('multiplyNoteValue(0.25', TUNE_NOTES));
const TWO_NOTES_WRONG = TUNE.replace("name: 'A'", "name: 'B'").replace("name: 'F'", "name: 'E'");
const voices = (wait: string) => ({
  code: start(1, notes('C4 E4 G4 E4')) + start(2, `${wait}\n${notes('C4 E4 G4 E4')}`),
});

testChecks([
  [
    'playsNotes',
    playsNotes(8),
    [tune(SCALE), song(`for (let i = 0; i < 8; i++) { ${notes('C4')} }`)],
    [tune('C4 D4'), song(inside('setVolume(0', STEPS))],
  ],
  [
    'playsDrums, an exact number',
    playsDrums(2, /clap/, 2),
    [song(drum('clap').repeat(2)), song(inside("setDrum('clap'", notes('C4 C4')))],
    [song(drum('kick').repeat(2)), song(drum('clap')), song(drum('clap').repeat(3))],
  ],
  [
    'lastsBars',
    lastsBars(2),
    [tune(SCALE), song(`await mouse.setTempo(200, '1/4');\n${notes('C4:1 D4:1')}`)],
    [tune('C4 D4 E4 F4')],
  ],
  [
    'playsAtTempo',
    playsAtTempo(120),
    [
      song(`await mouse.masterTempo(120, '1/4');\n${STEPS}`),
      song(`await mouse.setTempo(60, '1/2');\n${STEPS}`),
    ],
    [song(`await mouse.setTempo(100, '1/4');\n${STEPS}`), song('')],
  ],
  [
    'playsInThree',
    playsInThree,
    [song(`await mouse.setMeter(3, '1/4');\n${STEPS}`), tune(`${SCALE} D5`)],
    [tune(SCALE)],
  ],
  [
    'hasMeter',
    hasMeter(/^5\//),
    [song(`await mouse.setMeter(5, '1/4');\n${STEPS}`)],
    [tune(SCALE)],
  ],
  ['isRealTune', isRealTune, [{ code: TUNE }], [tune(SCALE), tune('C4 C4 C4:1/2 D4')]],
  [
    'isInKey',
    isInKey('A', 'minor'),
    [tune('A3 B3 C4 E4 G#4 A4'), tune('E4 A3 C4 G4 E4 A3'), song(chord('E4 C4 A3'))],
    [tune('A3 C#4 E4 F#4 A4'), tune('C4 E4 G4 C5')],
  ],
  [
    'hasPartsTogether',
    hasPartsTogether,
    [{ code: start(1, STEPS) + start(2, LOW_NOTES) }, song(chord('C4 E4'))],
    [song(STEPS + LOW_NOTES)],
  ],
  [
    'hasBass',
    hasBass,
    [{ code: start(1, STEPS + STEPS) + start(2, LOW_NOTES) }, song(chord('C3 E4 G4').repeat(4))],
    [tune(SCALE), { code: start(1, STEPS) + start(2, STEPS) }],
  ],
  [
    'playsInstrument',
    playsInstrument(/flute/),
    [
      song(inside("setInstrument('sound.flute'", STEPS)),
      song(`await mouse.setDefaultInstrument('sound.flute');\n${STEPS}`),
    ],
    [tune(SCALE)],
  ],
  [
    'playsTune',
    playsTune('the tune', TUNE_STEPS),
    [{ code: TUNE }, { code: TUNE_AND_DRUMS }, song(inside('transpose(5', TUNE_NOTES))],
    [tune(SCALE)],
  ],
  [
    'playsTune in two voices',
    playsTune('a round', [0, 4, 7, 4], 2),
    [voices(inside("playNote('1/4'", 'await mouse.rest();'))],
    [voices('')],
  ],
  [
    'playsChords',
    playsChords(3, 2),
    [
      song(chord('C4 E4 G4') + chord('F4 A4 C5')),
      song(inside("chord('major'", notes('C4')).repeat(2)),
    ],
    [tune('C4 E4 G4 F4 A4 C5')],
  ],
  [
    'playsArpeggios',
    playsArpeggios('CEG', 'FAC'),
    [tune('C4 E4 G4 F4 A4 C5'), tune('G4 E4 C4 E4 C5 A4 F4 A4')],
    [song(chord('C4 E4 G4') + chord('F4 A4 C5')), tune('F4 A4 C5 D4 E4 B4')],
  ],
  [
    'getsLouder',
    getsLouder,
    [song(inside('crescendo(5', STEPS)), atVolumes([20, 70])],
    [tune(SCALE), song(inside('decrescendo(5', STEPS))],
  ],
  [
    'swings',
    swings,
    [
      song(inside("swing('1/24', '1/8'", STEPS.replaceAll('1/4', '1/8'))),
      tune('C4:3/16 D4:1/16 E4:3/16 F4:1/16 G4:3/16 A4:1/16 B4:3/16 C5:1/16'),
    ],
    [tune(SCALE)],
  ],
  [
    'playsTriplets',
    playsTriplets,
    [
      tune('C4:1/6 D4:1/6 E4:1/6 C4:1/6 D4:1/6 E4:1/6'),
      song(inside("tuplet('1/2'", notes('C4 D4 E4')).repeat(2)),
    ],
    [tune(SCALE), tune('C4:3/8 D4:1/8 C4:3/8 D4:1/8 C4:3/8')],
  ],
  [
    'playsTwoTunings',
    playsTwoTunings,
    [song(tuned('pythagorean') + tuned('equal'))],
    [song(tuned('equal') + tuned('equal'))],
  ],
  ['repeatsSofter', repeatsSofter, [atVolumes([60, 40, 20, 10])], [tune(`${SCALE} ${SCALE}`)]],
  ['hasNote', hasNote('Eb'), [tune('Eb4'), tune('D#5')], [tune('E4')]],
  [
    'keepsTune',
    keepsTune(),
    [TUNE_AND_DRUMS, FASTER, TUNE + start(2, LOW_NOTES)].map((code) => ({ before: TUNE, code })),
    [start(1, STEPS + STEPS), TWO_NOTES_WRONG].map((code) => ({ before: TUNE, code })),
  ],
  [
    'keepsTune, an octave up',
    keepsTune('any speed', 12),
    [{ before: TUNE, code: TUNE.replaceAll('octave: 4', 'octave: 5') }],
    [{ before: TUNE }],
  ],
  [
    'keepsTune at its speed',
    keepsTune('same speed'),
    [{ before: TUNE, code: TUNE_AND_DRUMS }],
    [{ before: TUNE, code: FASTER }],
  ],
  [
    'keepsTune, faster',
    keepsTune('faster'),
    [FASTER, SHORTER].map((code) => ({ before: TUNE, code })),
    [TUNE, SLOWER].map((code) => ({ before: TUNE, code })),
  ],
  [
    'keepsTune, slower',
    keepsTune('slower'),
    [{ before: TUNE, code: SLOWER }],
    [{ before: TUNE, code: FASTER }],
  ],
  [
    'keepsDrums',
    keepsDrums,
    [{ before: TUNE_AND_DRUMS, code: TUNE_AND_DRUMS.replace('90', '120') }],
    [{ before: TUNE_AND_DRUMS, code: TUNE }],
  ],
]);
