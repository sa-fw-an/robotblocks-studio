import { useEffect, useRef, useState } from 'react';
import type { BlockId, PlainValue, PluginApi, ToolAction } from '@rbs/plugin-api';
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

/** Playing the recording back: whether it plays, and a press that starts or stops it. */
export function usePlayback(api: PluginApi, recording: Recording) {
  const [isPlaying, setIsPlaying] = useState(false);
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const togglePlay = () => {
    if (stop.current !== undefined) {
      stop.current();
      return;
    }
    setIsPlaying(true);
    const soundOf = (key: ToolKey, seconds: number) =>
      keySound(api, key, seconds, recording.instrument ?? DEFAULT_INSTRUMENT);
    const steps = recordingSteps(soundOf, recording.notes, recording.bpm);
    stop.current = api.services.get<SoundService>('sound').playPreview(steps, (step) => {
      if (step !== undefined) return;
      stop.current = undefined;
      setIsPlaying(false);
    });
  };
  return { isPlaying, togglePlay };
}

/** Play, or Stop while it plays: the tool's main action. With no notes there is nothing to play. */
export function playAction(
  api: PluginApi,
  playback: ReturnType<typeof usePlayback>,
  hasNotes: boolean,
): ToolAction {
  return {
    name: 'play',
    label: api.text.find(playback.isPlaying ? 'stop' : 'play'),
    icon: playback.isPlaying ? 'stop' : 'play',
    // Notes cleared while they play can still be stopped.
    isDisabled: !hasNotes && !playback.isPlaying,
    act: playback.togglePlay,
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
