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
import colors from './colors';
import memory from './memory';
import { MUSIC_SETTINGS } from './settings';
import { noteValueSlotType } from './slots/note-value';
import { pitchSlotType, pitchValueType } from './slots/pitch';

// The first release has only the core set of music blocks; the rest come in Step 4 (11 §5.5).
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
  ],
  palettes: [
    { name: 'rhythm', color: 'rhythm' },
    { name: 'meter', color: 'meter' },
    { name: 'pitch', color: 'pitch' },
  ],
  colors,
  slotTypes: [pitchSlotType, noteValueSlotType],
  valueTypes: [pitchValueType],
  memory,
  messages: ['notePlayed', 'tempoChanged', 'meterChanged'],
  settings: MUSIC_SETTINGS,
});
