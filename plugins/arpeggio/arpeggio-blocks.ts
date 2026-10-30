import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService, MusicTempoService } from '../music/services';
import type { NewBlock, ToolsService } from '../tools/services';
import type { SetupNote } from './arpeggio-setup';
import { readColumnCount, readSetupNotes } from './arpeggio-setup';
import type { Marks } from './marks';

const SECONDS_PER_MINUTE = 60;
// The tempo counts quarter notes a minute (07 §7).
const BEATS_PER_WHOLE_NOTE = 4;

/** The notes in the tool block's mouth and how many steps its grid has; v3's defaults when Settings › Tools… opened it. */
export function readArpeggioSetup(api: PluginApi, toolBlock: BlockId | undefined) {
  const project = api.program.read();
  const setup = api.services.get<ToolsService>('tools').listSetup(project, toolBlock);
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return {
    notes: readSetupNotes(setup, pitches),
    columnCount: readColumnCount(project, toolBlock),
  };
}

/** How many seconds this many whole notes last at the project's tempo, for previews. */
export function secondsOf(api: PluginApi, wholeNotes: number): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return (wholeNotes * BEATS_PER_WHOLE_NOTE * SECONDS_PER_MINUTE) / tempo;
}

// A marked step is the note moved up by the music plugin's own `transpose`, which spells it to suit the key.
function stepBlock(note: SetupNote, mark: number | undefined): NewBlock {
  const inside =
    mark === undefined
      ? { name: 'music.rest' }
      : { name: 'music.pitch', slots: { pitch: note.pitch } };
  const noteBlock: NewBlock = {
    name: 'music.note',
    slots: { value: note.value },
    inside: { do: [inside] },
  };
  if (mark === undefined || mark === 0) return noteBlock;
  return { name: 'music.transpose', slots: { semitones: mark }, inside: { do: [noteBlock] } };
}

/** Writes an action that plays each note once per step, as Play does, in one edit step (05 §4.3). */
export function saveArpeggio(api: PluginApi, notes: readonly SetupNote[], marks: Marks): void {
  const tools = api.services.get<ToolsService>('tools');
  const word = api.text.find('actionName');
  const blocks = notes.flatMap((note) => marks.map((mark) => stepBlock(note, mark)));
  api.program.apply(tools.addActionStep(api.program.read(), word, blocks, 'arpeggio.steps.save'));
}
