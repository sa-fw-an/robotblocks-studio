import type { LogicService } from '../logic/services';
import type { StageGridsService } from '../stage/services';
import { definePlugin } from '@rbs/plugin-api';
import noteBlock from './blocks/note';
import relativePitchBlock from './blocks/relative-pitch';
import restBlock from './blocks/rest';
import dotBlock from './blocks/dot';
import tieBlock from './blocks/tie';
import noteValueBlock from './blocks/note-value';
import setTempoBlock from './blocks/set-tempo';
import masterTempoBlock from './blocks/master-tempo';
import setMeterBlock from './blocks/set-meter';
import onEveryBeatBlock from './blocks/on-every-beat';
import onEveryNoteBlock from './blocks/on-every-note';
import beatCountBlock from './blocks/beat-count';
import notesPlayedBlock from './blocks/notes-played';
import wholeNotesPlayedBlock from './blocks/whole-notes-played';
import noteCountBlock from './blocks/note-count';
import noteValuesSumBlock from './blocks/note-values-sum';
import noteCountInsideBlock from './blocks/note-count-inside';
import noteValuesSumInsideBlock from './blocks/note-values-sum-inside';
import pitchBlock from './blocks/pitch';
import pitchNumberBlock from './blocks/pitch-number';
import hertzBlock from './blocks/hertz';
import stepPitchBlock from './blocks/step-pitch';
import sharpBlock from './blocks/sharp';
import flatBlock from './blocks/flat';
import currentPitchBlock from './blocks/current-pitch';
import pitchAsBlock from './blocks/pitch-as';
import randomSolfegeBlock from './blocks/random-solfege';
import scaleDegreeBlock from './blocks/scale-degree';
import nthModalPitchBlock from './blocks/nth-modal-pitch';
import accidentalBlock from './blocks/accidental';
import transposeBlock from './blocks/transpose';
import scalarTransposeBlock from './blocks/scalar-transpose';
import ratioTransposeBlock from './blocks/ratio-transpose';
import setOctaveBlock from './blocks/set-octave';
import invertBlock from './blocks/invert';
import setPitchNumberOffsetBlock from './blocks/set-pitch-number-offset';
import numberToPitchBlock from './blocks/number-to-pitch';
import numberToOctaveBlock from './blocks/number-to-octave';
import yToPitchBlock from './blocks/y-to-pitch';
import showStaffBlock from './blocks/show-staff';
import pitchToHertzBlock from './blocks/pitch-to-hertz';
import deltaPitchBlock from './blocks/delta-pitch';
import scalarDeltaPitchBlock from './blocks/scalar-delta-pitch';
import consonantStepUpBlock from './blocks/consonant-step-up';
import consonantStepDownBlock from './blocks/consonant-step-down';
import setKeyBlock from './blocks/set-key';
import movableDoBlock from './blocks/movable-do';
import scalarIntervalBlock from './blocks/scalar-interval';
import defineChordBlock from './blocks/define-chord';
import defineModeBlock from './blocks/define-mode';
import semitoneIntervalBlock from './blocks/semitone-interval';
import ratioIntervalBlock from './blocks/ratio-interval';
import chordBlock from './blocks/chord';
import chordNoteBlock from './blocks/chord-note';
import arpeggioBlock from './blocks/arpeggio';
import doublyBlock from './blocks/doubly';
import setTemperamentBlock from './blocks/set-temperament';
import keyBlock from './blocks/key';
import currentModeBlock from './blocks/current-mode';
import modeLengthBlock from './blocks/mode-length';
import intervalNumberBlock from './blocks/interval-number';
import intervalNameBlock from './blocks/interval-name';
import currentIntervalBlock from './blocks/current-interval';
import measureSemitonesBlock from './blocks/measure-semitones';
import measureScalarBlock from './blocks/measure-scalar';
import measureSemitonesInsideBlock from './blocks/measure-semitones-inside';
import measureScalarInsideBlock from './blocks/measure-scalar-inside';
import temperamentLengthBlock from './blocks/temperament-length';
import setInstrumentBlock from './blocks/set-instrument';
import vibratoBlock from './blocks/vibrato';
import staccatoBlock from './blocks/staccato';
import slurBlock from './blocks/slur';
import setVolumeBlock from './blocks/set-volume';
import crescendoBlock from './blocks/crescendo';
import decrescendoBlock from './blocks/decrescendo';
import setMasterVolumeBlock from './blocks/set-master-volume';
import changeMasterVolumeBlock from './blocks/change-master-volume';
import multiplyNoteValueBlock from './blocks/multiply-note-value';
import swingBlock from './blocks/swing';
import tupletBlock from './blocks/tuplet';
import simpleTupletBlock from './blocks/simple-tuplet';
import rhythmBlock from './blocks/rhythm';
import skipNotesBlock from './blocks/skip-notes';
import backwardBlock from './blocks/backward';
import duplicateBlock from './blocks/duplicate';
import noteSecondsBlock from './blocks/note-seconds';
import waitBeatsBlock from './blocks/wait-beats';
import neighbourBlock from './blocks/neighbour';
import semitoneNeighbourBlock from './blocks/semitone-neighbour';
import glideBlock from './blocks/glide';
import staccatoFactorBlock from './blocks/staccato-factor';
import slurFactorBlock from './blocks/slur-factor';
import setDefaultInstrumentBlock from './blocks/set-default-instrument';
import harmonicBlock from './blocks/harmonic';
import tremoloBlock from './blocks/tremolo';
import chorusBlock from './blocks/chorus';
import phaserBlock from './blocks/phaser';
import distortionBlock from './blocks/distortion';
import pickupBlock from './blocks/pickup';
import barCountBlock from './blocks/bar-count';
import onStrongBeatBlock from './blocks/on-strong-beat';
import onWeakBeatBlock from './blocks/on-weak-beat';
import tempoForBlock from './blocks/tempo-for';
import freeTimeBlock from './blocks/free-time';
import tempoBlock from './blocks/tempo';
import beatFactorBlock from './blocks/beat-factor';
import currentMeterBlock from './blocks/current-meter';
import accentBlock from './blocks/accent';
import setInstrumentVolumeBlock from './blocks/set-instrument-volume';
import instrumentVolumeForBlock from './blocks/instrument-volume-for';
import setPanBlock from './blocks/set-pan';
import volumeBlock from './blocks/volume';
import instrumentVolumeBlock from './blocks/instrument-volume';
import fixedPitchBlock from './blocks/fixed-pitch';
import fixedNoteValueBlock from './blocks/fixed-note-value';
import fixedInstrumentBlock from './blocks/fixed-instrument';
import colors from './colors';
import memory from './memory';
import { makeMusicService } from './music-service';
import { printedPitchText } from './printed-pitch';
import { makeBarsService } from './played-bars';
import { makeSettingsService } from './settings-service';
import { makeTempoService } from './tempo-service';
import { makeGrooveService } from './groove-service';
import type { MusicGroove } from './groove-service';
import { makeMixerService } from './mixer-service';
import type { MusicMixer } from './mixer-service';
import { makeModesService } from './modes-service';
import { makePitchesService } from './pitches-service';
import { makeKeyService } from './key-service';
import { makeNoteHearers } from './note-hearers';
import { makeTuningService } from './tuning-service';
import { MUSIC_SETTINGS } from './settings';
import { STACK_SOUND_ITEMS } from './stack-sound';
import { staffOffer } from './staff-choices';
import { MUSIC_TEMPLATES } from './templates';
import { upgrades } from './upgrades';
import { makeWordsService } from './words-service';
import { noteValueSlotType } from './slots/note-value';
import { pitchSlotType } from './slots/pitch';

export default definePlugin({
  blocks: [
    noteBlock,
    fixedNoteValueBlock,
    restBlock,
    dotBlock,
    tieBlock,
    noteValueBlock,
    setTempoBlock,
    masterTempoBlock,
    setMeterBlock,
    onEveryBeatBlock,
    onEveryNoteBlock,
    beatCountBlock,
    notesPlayedBlock,
    wholeNotesPlayedBlock,
    noteCountBlock,
    noteValuesSumBlock,
    noteCountInsideBlock,
    noteValuesSumInsideBlock,
    pitchBlock,
    fixedPitchBlock,
    pitchNumberBlock,
    hertzBlock,
    stepPitchBlock,
    relativePitchBlock,
    sharpBlock,
    flatBlock,
    currentPitchBlock,
    pitchAsBlock,
    randomSolfegeBlock,
    scaleDegreeBlock,
    nthModalPitchBlock,
    accidentalBlock,
    transposeBlock,
    scalarTransposeBlock,
    ratioTransposeBlock,
    setOctaveBlock,
    invertBlock,
    setPitchNumberOffsetBlock,
    numberToPitchBlock,
    numberToOctaveBlock,
    yToPitchBlock,
    showStaffBlock,
    pitchToHertzBlock,
    deltaPitchBlock,
    scalarDeltaPitchBlock,
    consonantStepUpBlock,
    consonantStepDownBlock,
    setKeyBlock,
    movableDoBlock,
    scalarIntervalBlock,
    defineModeBlock,
    semitoneIntervalBlock,
    ratioIntervalBlock,
    chordBlock,
    arpeggioBlock,
    defineChordBlock,
    chordNoteBlock,
    doublyBlock,
    setTemperamentBlock,
    keyBlock,
    currentModeBlock,
    modeLengthBlock,
    intervalNumberBlock,
    intervalNameBlock,
    currentIntervalBlock,
    measureSemitonesBlock,
    measureScalarBlock,
    measureSemitonesInsideBlock,
    measureScalarInsideBlock,
    temperamentLengthBlock,
    setInstrumentBlock,
    fixedInstrumentBlock,
    vibratoBlock,
    staccatoBlock,
    slurBlock,
    setVolumeBlock,
    crescendoBlock,
    decrescendoBlock,
    setMasterVolumeBlock,
    changeMasterVolumeBlock,
    multiplyNoteValueBlock,
    swingBlock,
    tupletBlock,
    simpleTupletBlock,
    rhythmBlock,
    skipNotesBlock,
    backwardBlock,
    duplicateBlock,
    noteSecondsBlock,
    waitBeatsBlock,
    neighbourBlock,
    semitoneNeighbourBlock,
    glideBlock,
    staccatoFactorBlock,
    slurFactorBlock,
    setDefaultInstrumentBlock,
    harmonicBlock,
    tremoloBlock,
    chorusBlock,
    phaserBlock,
    distortionBlock,
    pickupBlock,
    barCountBlock,
    onStrongBeatBlock,
    onWeakBeatBlock,
    tempoForBlock,
    freeTimeBlock,
    tempoBlock,
    beatFactorBlock,
    currentMeterBlock,
    accentBlock,
    setInstrumentVolumeBlock,
    instrumentVolumeForBlock,
    setPanBlock,
    volumeBlock,
    instrumentVolumeBlock,
  ],
  palettes: [
    { name: 'rhythm', color: 'rhythm', icon: 'quaver', area: 'rhythm' },
    { name: 'meter', color: 'meter', icon: 'metronome', area: 'rhythm' },
    { name: 'pitch', color: 'pitch', icon: 'rising', area: 'pitch' },
    { name: 'intervals', color: 'intervals', icon: 'span', area: 'pitch' },
    { name: 'tone', color: 'tone', icon: 'wave', area: 'tone' },
    { name: 'ornament', color: 'ornament', icon: 'trill', area: 'tone' },
    { name: 'volume', color: 'volume', icon: 'speaker', area: 'tone' },
  ],
  templates: MUSIC_TEMPLATES,
  colors,
  slotTypes: [pitchSlotType, noteValueSlotType],
  memory,
  messages: ['notePlayed', 'tempoChanged', 'meterChanged', 'keyChanged'],
  settings: MUSIC_SETTINGS,
  upgrades,
  blockMenuItems: STACK_SOUND_ITEMS,
  start(api) {
    api.services.provide('music', makeMusicService(api));
    api.services.provide('music.tuning', makeTuningService(api));
    api.services.provide('music.tempo', makeTempoService(api));
    const settings = makeSettingsService(api);
    api.services.provide('music.settings', settings);
    api.services.provide('music.bars', makeBarsService(settings));
    api.services.provide('music.pitches', makePitchesService());
    api.services.provide('music.modes', makeModesService());
    api.services.provide('music.key', makeKeyService(api));
    api.services.provide('music.notes', makeNoteHearers());
    api.services.provide('music.words', makeWordsService(api));
    api.services.provide('music.mixer', makeMixerService(api));
    api.services.provide('music.groove', makeGrooveService(api));
    api.services.find<LogicService>('logic')?.addValueText(printedPitchText);
    api.services
      .find<StageGridsService>('stage.grids')
      ?.offerGrids(staffOffer((key) => api.text.find(key)));
  },
  run: {
    threadStarted(api, ctx) {
      ctx.sharedMemory(memory).playedByStack[ctx.thread.stack] = ctx.memory(memory);
      api.services.get<MusicMixer>('music.mixer').threadStarted(ctx);
      api.services.get<MusicGroove>('music.groove').threadStarted(ctx);
    },
  },
});
