import { heading, item, paragraph } from './lesson';
import type { Lesson, Part } from './lesson';
import { LEVEL_5 } from './starters/level-5';
import { LEVEL_6 } from './starters/level-6';
import { LEVEL_7 } from './starters/level-7';
import { LEVEL_8 } from './starters/level-8';
import { LEVEL_9 } from './starters/level-9';
import { LEVEL_10 } from './starters/level-10';

// Most lessons tell their story in two paragraphs.
const STORY: readonly Part[] = [paragraph('story1'), paragraph('story2')];
const SECRETS: readonly Part[] = [heading('secrets'), paragraph('secrets1')];

const SHAPE_REEF: Lesson = {
  number: 5,
  island: 'reef',
  parts: [...STORY, heading('mission'), paragraph('mission1'), paragraph('mission2'), ...SECRETS],
  help: [
    { name: 'divideCircle', hasWhy: true },
    { name: 'useBox', hasWhy: true },
    { name: 'colorShape', hasWhy: false },
    { name: 'extraPolygon', hasWhy: true },
  ],
  check: { kind: 'shapes' },
  badges: [
    { name: 'shapeReefBuilder', criterion: 'completeBasicShapeSet' },
    { name: 'circleDivider', criterion: 'usedGeometryDivision' },
    { name: 'boxGeometer', criterion: 'usedBoxVariable' },
    { name: 'reefColorist', criterion: 'changedShapeColor' },
    { name: 'polygonExplorer', criterion: 'createdExtraPolygon' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_5,
};

const LAGOON: Lesson = {
  number: 6,
  island: 'reef',
  parts: [
    ...STORY,
    heading('mission'),
    paragraph('mission1'),
    item('item1'),
    item('item2'),
    item('item3'),
    paragraph('mission2'),
    ...SECRETS,
  ],
  help: [
    { name: 'turnMotion', hasWhy: true },
    { name: 'noteMotion', hasWhy: true },
    { name: 'pitchVoice', hasWhy: true },
    { name: 'extraRipple', hasWhy: true },
  ],
  check: { kind: 'polyrhythm' },
  badges: [
    { name: 'lagoonConductor', criterion: 'completeAnimatedPolyrhythm' },
    { name: 'extraRippleMaker', criterion: 'createdExtraPolyrhythmDivisor' },
    { name: 'avatarSpark', criterion: 'usedAvatarAnimation' },
    { name: 'noteMotionMapper', criterion: 'usedNoteValueMotion' },
    { name: 'singingRipple', criterion: 'createdPitchPolyrhythm' },
    { name: 'spinChoreographer', criterion: 'changedAnimationTurn' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_6,
};

const SIGNAL_RING: Lesson = {
  number: 7,
  island: 'bay',
  parts: [
    ...STORY,
    heading('tricks'),
    paragraph('tricks1'),
    paragraph('tricks2'),
    heading('mission'),
    paragraph('mission1'),
    ...['item1', 'item2', 'item3', 'item4'].map(item),
    paragraph('mission2'),
    heading('think'),
    ...['think1', 'think2', 'think3', 'think4'].map(item),
    ...SECRETS,
  ],
  help: [
    { name: 'addTurtles', hasWhy: true },
    { name: 'ringDrum', hasWhy: true },
    { name: 'toggleTrick', hasWhy: true },
    { name: 'readBox', hasWhy: true },
    { name: 'turtleDance', hasWhy: true },
  ],
  check: { kind: 'signalRing' },
  badges: [
    { name: 'ringConductor', criterion: 'completeCircularRhythmRing' },
    { name: 'toggleTrickster', criterion: 'usedOneMinusToggle' },
    { name: 'ringDrummer', criterion: 'playedRingDrum' },
    { name: 'turtleRingmaker', criterion: 'builtTurtleRing' },
    { name: 'boxReader', criterion: 'readBoxValue' },
    { name: 'ringDancer', criterion: 'changedAnimationTurn' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_7,
};

const STARLIGHT: Lesson = {
  number: 8,
  island: 'summit',
  parts: [
    ...STORY,
    heading('song'),
    paragraph('song1'),
    ...['phraseA1', 'phraseA2', 'phraseB'].map(item),
    paragraph('song2'),
    heading('mission'),
    paragraph('mission1'),
    ...['item1', 'item2', 'item3', 'item4'].map(item),
    paragraph('mission2'),
    heading('think'),
    ...['think1', 'think2', 'think3'].map(item),
    ...SECRETS,
  ],
  help: [
    { name: 'renameChunks', hasWhy: true },
    { name: 'changeOctave', hasWhy: true },
    { name: 'useTranspose', hasWhy: false },
    { name: 'starDance', hasWhy: true },
    { name: 'harmonize', hasWhy: true },
  ],
  check: {
    kind: 'twinkle',
    actionNames: ['action', 'action1', 'action2', 'action3', 'action4', 'action5'],
  },
  badges: [
    { name: 'starSongKeeper', criterion: 'completeTwinkleForm' },
    { name: 'sandwichNamer', criterion: 'renamedChunks' },
    { name: 'highStar', criterion: 'changedOctave' },
    { name: 'starVariation', criterion: 'usedTranspose' },
    { name: 'starDancer', criterion: 'changedAnimationTurn' },
    { name: 'secondVoice', criterion: 'addedHarmonyVoice' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_8,
};

const LIGHTHOUSE: Lesson = {
  number: 9,
  island: 'lighthouse',
  parts: [...STORY, heading('mission'), paragraph('mission1'), ...SECRETS],
  help: [
    { name: 'swingPendulum', hasWhy: false },
    { name: 'changeTempo', hasWhy: false },
    { name: 'setMeter', hasWhy: false },
    { name: 'colorBeat', hasWhy: true },
  ],
  check: { kind: 'metronome' },
  badges: [
    { name: 'beaconKeeper', criterion: 'completeMetronome' },
    { name: 'pendulumSwinger', criterion: 'swungThePendulum' },
    { name: 'tempoMaster', criterion: 'changedTempo' },
    { name: 'meterMarker', criterion: 'setTheMeter' },
    { name: 'beatPainter', criterion: 'paintedTheBeat' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_9,
};

const SINGING_STONES: Lesson = {
  number: 10,
  island: 'stones',
  parts: [...STORY, heading('mission'), paragraph('mission1'), ...SECRETS],
  help: [
    { name: 'nameKeys', hasWhy: false },
    { name: 'spreadKeys', hasWhy: false },
    { name: 'addDrum', hasWhy: false },
    { name: 'addAvatar', hasWhy: false },
  ],
  check: { kind: 'pianoKeys' },
  badges: [
    { name: 'stoneSinger', criterion: 'completePianoKeys' },
    { name: 'keyNamer', criterion: 'namedTheKeys' },
    { name: 'keySpacer', criterion: 'spacedTheKeys' },
    { name: 'drumKey', criterion: 'playedRingDrum' },
    { name: 'avatarKey', criterion: 'usedAvatarAnimation' },
  ],
  learnedCount: 3,
  hasDoneTitle: true,
  starter: LEVEL_10,
};

/** The lessons past Echo Island, one island after another. */
export const SEA_LESSONS: readonly Lesson[] = [
  SHAPE_REEF,
  LAGOON,
  SIGNAL_RING,
  STARLIGHT,
  LIGHTHOUSE,
  SINGING_STONES,
];
