import { definePlugin } from '@rbs/plugin-api';
import noteBlock from './blocks/note';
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
import pitchBlock from './blocks/pitch';
import pitchNumberBlock from './blocks/pitch-number';
import hertzBlock from './blocks/hertz';
import stepPitchBlock from './blocks/step-pitch';
import sharpBlock from './blocks/sharp';
import flatBlock from './blocks/flat';
import currentPitchBlock from './blocks/current-pitch';
import pitchAsBlock from './blocks/pitch-as';
import setKeyBlock from './blocks/set-key';
import movableDoBlock from './blocks/movable-do';
import scalarIntervalBlock from './blocks/scalar-interval';
import setInstrumentBlock from './blocks/set-instrument';
import vibratoBlock from './blocks/vibrato';
import staccatoBlock from './blocks/staccato';
import slurBlock from './blocks/slur';
import setVolumeBlock from './blocks/set-volume';
import crescendoBlock from './blocks/crescendo';
import setMasterVolumeBlock from './blocks/set-master-volume';
// Step 4: the rest of the Rhythm, Ornament and Tone palettes.
import multiplyNoteValueBlock from './blocks/multiply-note-value';
import swingBlock from './blocks/swing';
import tupletBlock from './blocks/tuplet';
import rhythmBlock from './blocks/rhythm';
import skipNotesBlock from './blocks/skip-notes';
import backwardBlock from './blocks/backward';
import duplicateBlock from './blocks/duplicate';
import noteSecondsBlock from './blocks/note-seconds';
import waitBeatsBlock from './blocks/wait-beats';
import neighbourBlock from './blocks/neighbour';
import glideBlock from './blocks/glide';
import staccatoFactorBlock from './blocks/staccato-factor';
import slurFactorBlock from './blocks/slur-factor';
import setDefaultInstrumentBlock from './blocks/set-default-instrument';
import harmonicBlock from './blocks/harmonic';
import tremoloBlock from './blocks/tremolo';
import chorusBlock from './blocks/chorus';
import phaserBlock from './blocks/phaser';
import distortionBlock from './blocks/distortion';
import colors from './colors';
import memory from './memory';
import { makeMusicService } from './music-service';
import { MUSIC_SETTINGS } from './settings';
import { noteValueSlotType } from './slots/note-value';
import { pitchSlotType, pitchValueType } from './slots/pitch';

export default definePlugin({
  blocks: [
    noteBlock,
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
    pitchBlock,
    pitchNumberBlock,
    hertzBlock,
    stepPitchBlock,
    sharpBlock,
    flatBlock,
    currentPitchBlock,
    pitchAsBlock,
    setKeyBlock,
    movableDoBlock,
    scalarIntervalBlock,
    setInstrumentBlock,
    vibratoBlock,
    staccatoBlock,
    slurBlock,
    setVolumeBlock,
    crescendoBlock,
    setMasterVolumeBlock,
    multiplyNoteValueBlock,
    swingBlock,
    tupletBlock,
    rhythmBlock,
    skipNotesBlock,
    backwardBlock,
    duplicateBlock,
    noteSecondsBlock,
    waitBeatsBlock,
    neighbourBlock,
    glideBlock,
    staccatoFactorBlock,
    slurFactorBlock,
    setDefaultInstrumentBlock,
    harmonicBlock,
    tremoloBlock,
    chorusBlock,
    phaserBlock,
    distortionBlock,
  ],
  palettes: [
    { name: 'rhythm', color: 'rhythm' },
    { name: 'meter', color: 'meter' },
    { name: 'pitch', color: 'pitch' },
    { name: 'intervals', color: 'intervals' },
    { name: 'tone', color: 'tone' },
    { name: 'ornament', color: 'ornament' },
    { name: 'volume', color: 'volume' },
  ],
  colors,
  slotTypes: [pitchSlotType, noteValueSlotType],
  valueTypes: [pitchValueType],
  memory,
  messages: ['notePlayed', 'tempoChanged', 'meterChanged'],
  settings: MUSIC_SETTINGS,
  start(api) {
    api.services.provide('music', makeMusicService(api));
  },
});
