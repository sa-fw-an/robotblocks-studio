import type { BlockId, PlainValue, PluginApi, ToolAction, ToolPlayer } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { ToolsService, WrittenBlocks } from '../tools/services';
import { DEFAULT_INSTRUMENT, keySound } from './key-sounds';
import { recordingSteps } from './play-recording';
import { recordingBlocks } from './recording';
import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';

/** What a recording writes: its notes, at this tempo, on this instrument if one is picked or the setup names one. */
export type Recording = {
  notes: readonly RecordedNote[];
  bpm: number;
  instrument: string | undefined;
};

/** The edit step that writes the recording over the blocks the tool made before, or as a new stack when those are gone. */
export function writeKeyboardStep(
  api: PluginApi,
  { notes, bpm, instrument }: Recording,
  made: PlainValue | undefined,
  toolBlock: BlockId | undefined,
): WrittenBlocks {
  const tools = api.services.get<ToolsService>('tools');
  // The new stack can go anywhere, so its pitches are spelled for the project's key setting.
  const key = api.services.get<MusicKeyService>('music.key');
  const project = api.program.read();
  return tools.writeAgainStep(project, {
    blocks: recordingBlocks(notes, bpm, (semitone) => key.spellInProjectKey(semitone), instrument),
    made: tools.stillMade(project, made),
    label: 'music-keyboard.steps.makeNotes',
    toolBlock,
  });
}

// Plays the recording as a preview, telling `showNote` which note sounds. Gives back its stop.
function playRecording(
  api: PluginApi,
  { notes, bpm, instrument = DEFAULT_INSTRUMENT }: Recording,
  showNote: (note: number | undefined) => void,
): () => void {
  const soundOf = (key: ToolKey, seconds: number) => keySound(api, key, seconds, instrument);
  const steps = recordingSteps(soundOf, notes, bpm);
  return api.services.get<SoundService>('sound').playPreview(steps, showNote);
}

/** Play, or Stop while it plays: the tool's main action. With no notes there is nothing to play. */
export function playAction(api: PluginApi, player: ToolPlayer, recording: Recording): ToolAction {
  return {
    name: 'play',
    label: api.text.find(player.isPlaying ? 'stop' : 'play'),
    icon: player.isPlaying ? 'stop' : 'play',
    // Notes cleared while they play can still be stopped.
    isDisabled: recording.notes.length === 0 && !player.isPlaying,
    act: () => {
      if (player.isPlaying) player.stop();
      else player.play((showNote) => playRecording(api, recording, showNote));
    },
  };
}

/** An action that needs recorded notes, like Make blocks or Clear. */
export function notesAction(
  api: PluginApi,
  name: 'makeBlocks' | 'updateBlocks' | 'clear',
  hasNotes: boolean,
  act: () => void,
): ToolAction {
  return {
    name,
    label: api.text.find(name),
    icon: name === 'clear' ? 'trash' : 'blocks',
    isDisabled: !hasNotes,
    act,
  };
}
