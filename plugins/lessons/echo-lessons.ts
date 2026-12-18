import { heading, item, paragraph } from './lesson';
import type { Lesson } from './lesson';
import { LEVEL_1 } from './starters/level-1';
import { LEVEL_2 } from './starters/level-2';
import { LEVEL_3 } from './starters/level-3';
import { LEVEL_4 } from './starters/level-4';

const BRIDGE_SONG = ['A', 'A', 'B', 'A'];
const PETAL_TRAIL = ['Sakura', 'yayoi', 'miwatasu', 'yayoi', 'miwatasu', 'Sakura', 'miniyukan'];
// The petal trail blooms four times.
const PETAL_SONG = [...PETAL_TRAIL, ...PETAL_TRAIL, ...PETAL_TRAIL, ...PETAL_TRAIL];
// The octave of every pitch in the Sakura starter, lowest first, so moving a note is noticed.
const SAKURA_OCTAVES = [3, ...Array<number>(23).fill(4), 5];

const BRIDGE: Lesson = {
  number: 1,
  island: 'echo',
  parts: [
    paragraph('story1'),
    { kind: 'map', words: BRIDGE_SONG },
    paragraph('story2'),
    heading('mission'),
    paragraph('mission1'),
    paragraph('mission2'),
    heading('secrets'),
    paragraph('secrets1'),
  ],
  help: [
    { name: 'changeOctave', hasWhy: false },
    { name: 'useTranspose', hasWhy: false },
    { name: 'makeLonger', hasWhy: true },
    { name: 'renameChunks', hasWhy: false },
  ],
  check: {
    kind: 'pattern',
    pattern: BRIDGE_SONG,
    actionNames: ['A', 'B'],
    octaves: [4, 4, 4, 4, 4],
  },
  badges: [
    { name: 'bridgeBuilder', criterion: 'completePattern' },
    { name: 'nameKeeper', criterion: 'renamedChunks' },
    { name: 'skyBuilder', criterion: 'changedOctave' },
    { name: 'melodyShifter', criterion: 'usedTranspose' },
    { name: 'treasureCoin', criterion: 'createdVariation' },
  ],
  learnedCount: 2,
  hasDoneTitle: false,
  starter: LEVEL_1,
};

const SAKURA: Lesson = {
  number: 2,
  island: 'echo',
  parts: [
    paragraph('story1'),
    paragraph('story2'),
    heading('mission'),
    { kind: 'map', words: PETAL_TRAIL },
    paragraph('mission1'),
    heading('secrets'),
    paragraph('secrets1'),
  ],
  help: [
    { name: 'renameChunks', hasWhy: false },
    { name: 'changeOctave', hasWhy: false },
    { name: 'useTranspose', hasWhy: false },
    { name: 'makeLonger', hasWhy: true },
  ],
  check: {
    kind: 'pattern',
    pattern: PETAL_SONG,
    actionNames: ['Sakura', 'yayoi', 'miwatasu', 'miniyukan'],
    octaves: SAKURA_OCTAVES,
  },
  badges: [
    { name: 'sakuraEcho', criterion: 'completePattern' },
    { name: 'groveNameKeeper', criterion: 'renamedChunks' },
    { name: 'petalLifter', criterion: 'changedOctave' },
    { name: 'groveShifter', criterion: 'usedTranspose' },
    { name: 'petalTrailCoin', criterion: 'createdVariation' },
  ],
  learnedCount: 2,
  hasDoneTitle: false,
  starter: LEVEL_2,
};

const PULSE_CAVE: Lesson = {
  number: 3,
  island: 'echo',
  parts: [
    paragraph('story1'),
    paragraph('story2'),
    heading('mission'),
    paragraph('mission1'),
    paragraph('mission2'),
    heading('secrets'),
    paragraph('secrets1'),
  ],
  help: [
    { name: 'openMaker', hasWhy: false },
    { name: 'saveRhythm', hasWhy: true },
    { name: 'changeLength', hasWhy: true },
    { name: 'swapDrum', hasWhy: false },
    { name: 'drumMachine', hasWhy: false },
  ],
  check: { kind: 'rhythmMaker' },
  badges: [
    { name: 'pulseCaveKeeper', criterion: 'completeRhythmWorkflow' },
    { name: 'beatShaper', criterion: 'changedRhythmLength' },
    { name: 'drumTaster', criterion: 'changedDrumSound' },
    { name: 'drumMachineBuilder', criterion: 'savedDrumMachine' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_3,
};

const BODY_BEAT: Lesson = {
  number: 4,
  island: 'echo',
  parts: [
    paragraph('story1'),
    paragraph('story2'),
    heading('mission'),
    paragraph('mission1'),
    item('half1'),
    item('half2'),
    paragraph('mission2'),
    paragraph('mission3'),
    paragraph('mission4'),
    heading('secrets'),
    paragraph('secrets1'),
  ],
  help: [
    { name: 'openPhraseMaker', hasWhy: false },
    { name: 'exportHalves', hasWhy: true },
    { name: 'loopGroove', hasWhy: true },
    { name: 'swapBodySounds', hasWhy: true },
    { name: 'remixGroove', hasWhy: true },
  ],
  check: { kind: 'phraseMakerDrums', leastDrums: 6 },
  badges: [
    { name: 'bodyBeatBuilder', criterion: 'completePhraseWorkflow' },
    { name: 'twoPartMapper', criterion: 'completedTwoPartForm' },
    { name: 'loopLeader', criterion: 'usedRepeatLoop' },
    { name: 'bodySoundDesigner', criterion: 'changedPhraseDrums' },
    { name: 'coveRemixer', criterion: 'createdPhraseVariation' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_4,
};

/** The four lessons of Echo Island. */
export const ECHO_LESSONS: readonly Lesson[] = [BRIDGE, SAKURA, PULSE_CAVE, BODY_BEAT];
