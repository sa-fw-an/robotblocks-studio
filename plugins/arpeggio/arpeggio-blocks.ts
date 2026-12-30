import { applyAndShow } from '@rbs/plugin-api';
import type { BlockId, NewBlock, PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import type { SetupNote } from './arpeggio-setup';
import { readColumnCount, readSetupNotes } from './arpeggio-setup';
import type { Marks } from './marks';

/** The notes in the tool block's mouth and how many steps its grid has; the defaults when Settings › Tools… opened it. */
export function readArpeggioSetup(api: PluginApi, toolBlock: BlockId | undefined) {
  const project = api.program.read();
  const setup = api.services.get<ToolsService>('tools').listSetup(project, toolBlock);
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return {
    notes: readSetupNotes(setup, pitches),
    columnCount: readColumnCount(project, toolBlock),
  };
}

// The action can play anywhere, so the note's pitch is written in letters for the project's key setting:
// movable do never moves a letter, so it plays as the tool previewed it.
function spellNote(note: SetupNote, api: PluginApi): SetupNote {
  const semitones = api.services.get<MusicPitchesService>('music.pitches').semitonesOf(note.pitch);
  if (semitones === undefined) return note;
  const key = api.services.get<MusicKeyService>('music.key');
  return { ...note, pitch: key.spellInProjectKey(semitones) };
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

/** Writes an action that plays each note once per step, as Play does, in one edit step. */
export function saveArpeggio(
  api: PluginApi,
  notes: readonly SetupNote[],
  marks: Marks,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const word = api.text.find('actionName');
  const blocks = notes
    .map((note) => spellNote(note, api))
    .flatMap((note) => marks.map((mark) => stepBlock(note, mark)));
  applyAndShow(
    api,
    tools.addActionStep(api.program.read(), { word, blocks }, 'arpeggio.steps.save', toolBlock),
  );
}
