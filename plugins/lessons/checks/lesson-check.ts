/** What Check My Work looks for in one lesson. Each kind is one lesson's goal. */
export type LessonCheck =
  // The actions called under Start match the pattern, with any names that keep its shape.
  | {
      kind: 'pattern';
      pattern: readonly string[];
      actionNames: readonly string[];
      octaves: readonly number[];
    }
  | { kind: 'rhythmMaker' }
  | { kind: 'phraseMakerDrums'; leastDrums: number }
  | { kind: 'shapes' }
  | { kind: 'polyrhythm' }
  | { kind: 'signalRing' }
  | { kind: 'twinkle'; actionNames: readonly string[] }
  | { kind: 'metronome' }
  | { kind: 'pianoKeys' };

/** What earns one badge. The `complete…` ones are a lesson's goal; the others are hidden discoveries. */
export type Criterion =
  | 'completePattern'
  | 'completeRhythmWorkflow'
  | 'completePhraseWorkflow'
  | 'completeBasicShapeSet'
  | 'completeAnimatedPolyrhythm'
  | 'completeCircularRhythmRing'
  | 'completeTwinkleForm'
  | 'completeMetronome'
  | 'completePianoKeys'
  | 'completedTwoPartForm'
  | 'usedRepeatLoop'
  | 'changedPhraseDrums'
  | 'createdPhraseVariation'
  | 'renamedChunks'
  | 'changedOctave'
  | 'usedTranspose'
  | 'createdVariation'
  | 'changedRhythmLength'
  | 'changedDrumSound'
  | 'savedDrumMachine'
  | 'usedGeometryDivision'
  | 'usedBoxVariable'
  | 'changedShapeColor'
  | 'createdExtraPolygon'
  | 'createdExtraPolyrhythmDivisor'
  | 'usedAvatarAnimation'
  | 'usedNoteValueMotion'
  | 'createdPitchPolyrhythm'
  | 'changedAnimationTurn'
  | 'usedOneMinusToggle'
  | 'playedRingDrum'
  | 'builtTurtleRing'
  | 'readBoxValue'
  | 'addedHarmonyVoice'
  | 'swungThePendulum'
  | 'changedTempo'
  | 'setTheMeter'
  | 'paintedTheBeat'
  | 'namedTheKeys'
  | 'spacedTheKeys';
