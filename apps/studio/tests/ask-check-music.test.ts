import { expect, test } from 'vitest';
import type { Check } from '../ask-check/ask-types';
import { notes, start, TUNE, TUNE_AND_DRUMS, TUNE_STEPS } from '../ask-check/asks/open-projects';
import {
  addsBass,
  changesSpeed,
  keepsDrums,
  keepsSpeed,
  keepsTune,
  playsAgain,
} from '../ask-check/checks/change-checks';
import {
  changesVolume,
  hasBass,
  hasMeter,
  hasNote,
  hasPartsTogether,
  hitsExactly,
  isInKey,
  isRealTune,
  lastsBars,
  playsArpeggios,
  playsAtTempo,
  playsChords,
  playsDrums,
  playsInstrument,
  playsInThree,
  playsNoDrums,
  playsNoNotes,
  playsNotes,
  playsTriplets,
  playsTune,
  playsTwoTunings,
  repeatsSofter,
  swings,
} from '../ask-check/checks/music-checks';
import { checkMade } from './ask-check-base';
import type { MadeAnswer } from './ask-check-base';

const inside = (call: string, body: string) => `await mouse.${call}, async () => {\n${body}\n});`;
const drums = (names: string) =>
  names
    .split(' ')
    .map((name) => `await mouse.playNote('1/4', async () => { await mouse.playDrum('${name}'); });`)
    .join('\n');
const chord = (pitches: string, value = '1/2') => {
  const inner = pitches
    .split(' ')
    .map(
      (pitch) =>
        `await mouse.playPitch({ name: '${pitch.slice(0, -1)}', octave: ${pitch.at(-1) ?? ''} });`,
    );
  return `await mouse.playNote('${value}', async () => { ${inner.join(' ')} });`;
};
const song = (body: string) => start(1, body);
const code = (body: string): MadeAnswer => ({ code: song(body) });

const STEPS = notes('C4 D4 E4 F4 G4 A4 B4 C5');
const FASTER_BY_TEMPO = TUNE.replace('90', '120');
const FASTER_BY_LENGTH = TUNE.replace(
  'await mouse.setInstrument',
  'await mouse.multiplyNoteValue(0.5, async () => {\nawait mouse.setInstrument',
).replace(/\}\);\n?\}\s*$/, '});\n});\n}');
const LOW_NOTES = notes('C3:1/2 G2:1/2 F2:1/2 G2:1/2 C3:1/2 F2:1/2 G2:1/2 C3:1/2');
const TWO_VOICES = (rest: string) =>
  start(1, notes('C4 E4 G4 E4')) + start(2, `${rest}\n${notes('C4 E4 G4 E4')}`);

type Case = [name: string, check: Check, right: MadeAnswer[], wrong: MadeAnswer[]];

const CASES: Case[] = [
  [
    'playsNotes',
    playsNotes(8),
    [code(STEPS), code(`for (let i = 0; i < 8; i++) { ${notes('C4')} }`)],
    [code(notes('C4 D4')), code(inside('setVolume(0', STEPS))],
  ],
  [
    'playsDrums',
    playsDrums(2, /clap/),
    [
      code(drums('clap clap')),
      code(`await mouse.setDrum('clap', async () => { ${notes('C4 C4')} });`),
    ],
    [code(drums('kick kick'))],
  ],
  ['hitsExactly', hitsExactly(2), [code(drums('clap clap'))], [code(drums('clap clap clap'))]],
  ['playsNoDrums', playsNoDrums, [code(STEPS)], [code(drums('kick'))]],
  ['playsNoNotes', playsNoNotes, [code(drums('kick'))], [code(STEPS)]],
  [
    'lastsBars',
    lastsBars(2),
    [code(STEPS), code(`await mouse.setTempo(200, '1/4');\n${notes('C4:1 D4:1')}`)],
    [code(notes('C4 D4 E4 F4'))],
  ],
  [
    'playsAtTempo',
    playsAtTempo(120),
    [
      code(`await mouse.masterTempo(120, '1/4');\n${STEPS}`),
      code(`await mouse.setTempo(60, '1/2');\n${STEPS}`),
    ],
    [code(`await mouse.setTempo(100, '1/4');\n${STEPS}`)],
  ],
  [
    'playsInThree',
    playsInThree,
    [code(`await mouse.setMeter(3, '1/4');\n${STEPS}`), code(notes('C4 D4 E4 F4 G4 A4 B4 C5 D5'))],
    [code(STEPS)],
  ],
  [
    'hasMeter',
    hasMeter(/^5\//),
    [code(`await mouse.setMeter(5, '1/4');\n${STEPS}`)],
    [code(STEPS)],
  ],
  ['isRealTune', isRealTune, [{ code: TUNE }], [code(STEPS), code(notes('C4 C4 C4:1/2 D4'))]],
  [
    'isInKey',
    isInKey('A', 'minor'),
    [code(notes('A3 B3 C4 E4 G#4 A4')), code(notes('E4 A3 C4 G4 E4 A3')), code(chord('E4 C4 A3'))],
    [code(notes('A3 C#4 E4 F#4 A4')), code(notes('C4 E4 G4 C5'))],
  ],
  [
    'hasPartsTogether',
    hasPartsTogether,
    [{ code: start(1, STEPS) + start(2, LOW_NOTES) }, code(chord('C4 E4'))],
    [code(STEPS + LOW_NOTES)],
  ],
  [
    'hasBass',
    hasBass,
    [
      { code: start(1, STEPS + STEPS) + start(2, LOW_NOTES) },
      code([1, 2, 3, 4].map(() => chord('C3 E4 G4')).join('\n')),
    ],
    [code(STEPS), { code: start(1, STEPS) + start(2, STEPS) }],
  ],
  [
    'playsInstrument',
    playsInstrument(/flute/),
    [
      code(inside("setInstrument('sound.flute'", STEPS)),
      code(`await mouse.setDefaultInstrument('sound.flute');\n${STEPS}`),
    ],
    [code(STEPS)],
  ],
  [
    'playsTune',
    playsTune('the tune', TUNE_STEPS),
    [{ code: TUNE }, { code: TUNE_AND_DRUMS }, code(inside('transpose(5', notesOf(TUNE)))],
    [code(STEPS)],
  ],
  [
    'playsTune in two voices',
    playsTune('a round', [0, 4, 7, 4], 2),
    [{ code: TWO_VOICES(notes('C4').replace(/playPitch\(.*?\}\)/, 'rest()')) }],
    [{ code: TWO_VOICES('') }],
  ],
  [
    'playsChords',
    playsChords(3, 2),
    [
      code(chord('C4 E4 G4') + chord('F4 A4 C5')),
      code(
        [1, 2].map(() => `await mouse.chord('major', async () => { ${notes('C4')} });`).join('\n'),
      ),
    ],
    [code(notes('C4 E4 G4 F4 A4 C5'))],
  ],
  [
    'playsArpeggios',
    playsArpeggios('C E G', 'F A C'),
    [code(notes('C4 E4 G4 F4 A4 C5')), code(notes('G4 E4 C4 E4 C5 A4 F4 A4'))],
    [code(chord('C4 E4 G4') + chord('F4 A4 C5')), code(notes('F4 A4 C5 D4 E4 B4'))],
  ],
  [
    'changesVolume',
    changesVolume(1),
    [
      code(inside('crescendo(5', STEPS)),
      code(inside('setVolume(20', notes('C4')) + inside('setVolume(70', notes('C4'))),
    ],
    [code(STEPS), code(inside('decrescendo(5', STEPS))],
  ],
  [
    'swings',
    swings,
    [
      code(
        inside(
          "swing('1/24', '1/8'",
          notes('C4:1/8 D4:1/8 E4:1/8 F4:1/8 G4:1/8 A4:1/8 B4:1/8 C5:1/8'),
        ),
      ),
      code(notes('C4:3/16 D4:1/16 E4:3/16 F4:1/16 G4:3/16 A4:1/16 B4:3/16 C5:1/16')),
    ],
    [code(STEPS)],
  ],
  [
    'playsTriplets',
    playsTriplets,
    [
      code(notes('C4:1/6 D4:1/6 E4:1/6 C4:1/6 D4:1/6 E4:1/6')),
      code(`await mouse.tuplet('1/2', async () => { ${notes('C4 D4 E4')} });`.repeat(2)),
    ],
    [code(STEPS), code(notes('C4:3/8 D4:1/8 C4:3/8 D4:1/8 C4:3/8'))],
  ],
  [
    'playsTwoTunings',
    playsTwoTunings,
    [
      code(
        `await mouse.setTemperament('pythagorean', { name: 'C', octave: 4 });\n${notes('C4 G4')}\nawait mouse.setTemperament('equal', { name: 'C', octave: 4 });\n${notes('C4 G4')}`,
      ),
    ],
    [code(notes('C4 G4 C4 G4'))],
  ],
  [
    'repeatsSofter',
    repeatsSofter,
    [code([60, 40, 20, 10].map((volume) => inside(`setVolume(${volume}`, notes('C4'))).join('\n'))],
    [code(STEPS + STEPS)],
  ],
  ['hasNote', hasNote('Eb'), [code(notes('Eb4')), code(notes('D#5'))], [code(notes('E4'))]],
  [
    'keepsTune',
    keepsTune(),
    [
      { before: TUNE, code: TUNE_AND_DRUMS },
      { before: TUNE, code: FASTER_BY_TEMPO },
      { before: TUNE, code: TUNE + start(2, LOW_NOTES) },
    ],
    [
      { before: TUNE, code: song(STEPS + STEPS) },
      {
        before: TUNE,
        code: TUNE.replace("name: 'A'", "name: 'B'").replace("name: 'F'", "name: 'E'"),
      },
    ],
  ],
  [
    'keepsTune, shifted',
    keepsTune(12),
    [{ before: TUNE, code: TUNE.replaceAll('octave: 4', 'octave: 5') }],
    [{ before: TUNE, code: TUNE }],
  ],
  [
    'keepsSpeed',
    keepsSpeed,
    [{ before: TUNE, code: TUNE_AND_DRUMS }],
    [{ before: TUNE, code: FASTER_BY_TEMPO }],
  ],
  [
    'keepsDrums',
    keepsDrums,
    [{ before: TUNE_AND_DRUMS, code: TUNE_AND_DRUMS.replace('90', '120') }],
    [{ before: TUNE_AND_DRUMS, code: TUNE }],
  ],
  [
    'changesSpeed',
    changesSpeed('faster'),
    [
      { before: TUNE, code: FASTER_BY_TEMPO },
      { before: TUNE, code: FASTER_BY_LENGTH },
    ],
    [
      { before: TUNE, code: TUNE },
      { before: TUNE, code: TUNE.replace('90', '70') },
    ],
  ],
  [
    'addsBass',
    addsBass,
    [{ before: TUNE, code: TUNE + start(2, LOW_NOTES) }],
    [
      { before: TUNE, code: TUNE },
      { before: TUNE, code: TUNE + start(2, STEPS) },
    ],
  ],
  [
    'playsAgain',
    playsAgain(2),
    [
      { before: song(STEPS), code: song(`for (let i = 0; i < 2; i++) { ${STEPS} }`) },
      { before: song(STEPS), code: song(STEPS + STEPS) },
    ],
    [{ before: song(STEPS), code: song(STEPS) }],
  ],
];

// The notes of a program whose one stack plays them.
function notesOf(program: string): string {
  return program.match(/await mouse\.playNote.*/g)?.join('\n') ?? '';
}

test.each(CASES)(
  '%s takes each right answer and turns down each wrong one',
  async (_name, check, right, wrong) => {
    for (const made of right) expect(await checkMade(check, made)).toBeUndefined();
    for (const made of wrong) expect(await checkMade(check, made)).toBeTypeOf('string');
  },
);
