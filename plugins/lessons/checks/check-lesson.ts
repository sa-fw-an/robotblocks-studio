import type { Project } from '@rbs/plugin-api';
import { hasNamedKeys, isMetronomeDone, isPianoDone } from './beat-checks';
import type { Criterion, LessonCheck } from './lesson-check';
import {
  hasChangedOctave,
  hasCreatedVariation,
  hasRenamedActions,
  isPatternDone,
} from './pattern-checks';
import {
  hasChangedPhraseDrums,
  hasCreatedPhraseVariation,
  isPhraseLessonDone,
  isTwoPartForm,
} from './phrase-checks';
import { hasConnectedBlock, stackTopsNamed } from './project-walk';
import {
  hasChangedDrumSound,
  hasChangedRhythmLength,
  hasExtraDivisor,
  hasSavedDrumMachine,
  hasTwoAndThreeRhythms,
  isRhythmMakerDone,
} from './rhythm-checks';
import { hasToggleBox, isSignalRingDone } from './ring-checks';
import { hasExtraPolygon, isShapeSetDone } from './shape-checks';
import { isTwinkleDone } from './song-checks';

const EVERY_NOTE_BLOCKS = ['music.on-every-note', 'music.on-every-beat'];
// A ring passes the signal round once the conductor has two turtles to call.
const LEAST_RING_TURTLES = 3;
const LEAST_HARMONY_VOICES = 2;

// Badges earned by connecting one of these blocks to a stack.
const USED_BLOCK_BADGES: Partial<Record<Criterion, readonly string[]>> = {
  usedRepeatLoop: ['logic.repeat'],
  usedTranspose: [
    'music.transpose',
    'music.scalar-transpose',
    'music.ratio-transpose',
    'music.invert',
  ],
  usedGeometryDivision: ['logic.divide'],
  usedBoxVariable: ['logic.set', 'logic.get'],
  changedShapeColor: ['turtle.set-color', 'turtle.set-hue', 'turtle.set-shade', 'turtle.set-grey'],
  usedAvatarAnimation: ['media.costume'],
  usedNoteValueMotion: [
    'music.note-value',
    'music.notes-played',
    'music.whole-notes-played',
    'music.note-values-sum',
    'music.note-count',
    'music.note-values-sum-inside',
    'music.note-count-inside',
    'music.beat-count',
    'music.bar-count',
    'ensemble.thread-note-value',
    'ensemble.thread-notes-played',
  ],
  createdPitchPolyrhythm: [
    'music.pitch',
    'music.set-instrument',
    'music.nth-modal-pitch',
    'music.hertz',
    'music.step-pitch',
  ],
  changedAnimationTurn: ['turtle.right', 'turtle.left', 'turtle.set-heading', 'turtle.arc'],
  playedRingDrum: ['drums.play-drum', 'drums.set-drum', 'drums.play-noise'],
  readBoxValue: ['logic.get'],
  spacedTheKeys: ['turtle.set-xy', 'ensemble.set-thread-xy'],
  swungThePendulum: ['turtle.set-heading'],
  changedTempo: ['music.master-tempo', 'music.set-tempo', 'music.tempo-for'],
  setTheMeter: ['music.set-meter'],
  paintedTheBeat: ['music.beat-count'],
};

function isPolyrhythmDone(project: Project): boolean {
  return (
    hasTwoAndThreeRhythms(project) &&
    hasConnectedBlock(project, EVERY_NOTE_BLOCKS) &&
    hasConnectedBlock(project, ['media.costume'])
  );
}

function countStarts(project: Project): number {
  return stackTopsNamed(project, 'logic.start').length;
}

/** True when the project meets the lesson's goal, as Check My Work asks. */
export function isLessonDone(project: Project, check: LessonCheck): boolean {
  switch (check.kind) {
    case 'pattern':
      return isPatternDone(project, check.pattern);
    case 'rhythmMaker':
      return isRhythmMakerDone(project);
    case 'phraseMakerDrums':
      return isPhraseLessonDone(project, check.leastDrums);
    case 'shapes':
      return isShapeSetDone(project);
    case 'polyrhythm':
      return isPolyrhythmDone(project);
    case 'signalRing':
      return isSignalRingDone(project);
    case 'twinkle':
      return isTwinkleDone(project);
    case 'metronome':
      return isMetronomeDone(project);
    case 'pianoKeys':
      return isPianoDone(project);
  }
}

// The badges that need the lesson's pattern or its starter names.
function hasActionNameEvidence(
  project: Project,
  criterion: Criterion,
  check: LessonCheck,
): boolean {
  if (criterion === 'createdVariation') {
    return check.kind === 'pattern' && hasCreatedVariation(project, check.pattern);
  }
  if (check.kind !== 'pattern' && check.kind !== 'twinkle') return false;
  return criterion === 'renamedChunks' && hasRenamedActions(project, check.actionNames);
}

// The badges that need the lesson's own data: its goal, its pattern, its starter names or its octaves.
function hasLessonDataEvidence(
  project: Project,
  criterion: Criterion,
  check: LessonCheck,
): boolean {
  if (criterion === 'completePattern') return isLessonDone(project, check);
  if (criterion === 'changedOctave') {
    return hasChangedOctave(project, check.kind === 'pattern' ? check.octaves : undefined);
  }
  if (criterion === 'completePhraseWorkflow') {
    return check.kind === 'phraseMakerDrums' && isPhraseLessonDone(project, check.leastDrums);
  }
  return hasActionNameEvidence(project, criterion, check);
}

// The badges for a lesson's goal, which any lesson can earn, and the hidden discoveries that need more than one block.
const WORK_BADGES: Partial<Record<Criterion, (project: Project) => boolean>> = {
  completeRhythmWorkflow: isRhythmMakerDone,
  completeBasicShapeSet: isShapeSetDone,
  completeAnimatedPolyrhythm: isPolyrhythmDone,
  completeCircularRhythmRing: isSignalRingDone,
  completeTwinkleForm: isTwinkleDone,
  completeMetronome: isMetronomeDone,
  completePianoKeys: isPianoDone,
  completedTwoPartForm: isTwoPartForm,
  changedPhraseDrums: hasChangedPhraseDrums,
  createdPhraseVariation: hasCreatedPhraseVariation,
  changedRhythmLength: hasChangedRhythmLength,
  changedDrumSound: hasChangedDrumSound,
  savedDrumMachine: hasSavedDrumMachine,
  createdExtraPolygon: hasExtraPolygon,
  createdExtraPolyrhythmDivisor: hasExtraDivisor,
  usedOneMinusToggle: hasToggleBox,
  builtTurtleRing: (project) => countStarts(project) >= LEAST_RING_TURTLES,
  addedHarmonyVoice: (project) => countStarts(project) >= LEAST_HARMONY_VOICES,
  namedTheKeys: hasNamedKeys,
};

/** True when the project shows the evidence one badge asks for. */
export function hasBadgeEvidence(
  project: Project,
  criterion: Criterion,
  check: LessonCheck,
): boolean {
  const usedBlocks = USED_BLOCK_BADGES[criterion];
  if (usedBlocks !== undefined) return hasConnectedBlock(project, usedBlocks);
  const workBadge = WORK_BADGES[criterion];
  if (workBadge !== undefined) return workBadge(project);
  return hasLessonDataEvidence(project, criterion, check);
}
