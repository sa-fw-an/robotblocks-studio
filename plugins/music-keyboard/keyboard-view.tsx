import type { ReactNode } from 'react';
import { useState, useSyncExternalStore } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import { AddKeyForm } from './add-key-form';
import { ExtraKeys } from './extra-keys';
import { makeKeyboardBlocks, notesAction, playAction } from './keyboard-actions';
import { KeyboardSettings } from './keyboard-settings';
import './music-keyboard.css';
import type { PianoKey } from './key-layout';
import { PianoKeys } from './piano-keys';
import { RecordedNotes } from './recorded-notes';
import { pitchKey } from './tool-keys';
import type { ToolKey } from './tool-keys';
import { useKeyboardTool } from './use-keyboard-tool';
import type { useRecorder } from './use-recorder';

type ShownKeysProps = {
  api: PluginApi;
  extraKeys: readonly ToolKey[];
  pianoKeys: readonly PianoKey[];
  recorder: ReturnType<typeof useRecorder>;
};

/** The piano keys, then the tool block's hertz and drum keys. */
function ShownKeys({ api, extraKeys, pianoKeys, recorder }: ShownKeysProps): ReactNode {
  const held = recorder.heldKeys;
  const musicKey = api.services.get<MusicKeyService>('music.key');
  // The key names draw again as soon as the project's key changes.
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  return (
    <>
      <PianoKeys
        keys={pianoKeys}
        heldKeys={held.flatMap((key) => (key.kind === 'pitch' ? [key.semitone] : []))}
        label={api.text.find('keys')}
        musicKey={musicKey}
        pressKey={(semitone) => {
          recorder.pressKey(pitchKey(semitone));
        }}
        releaseKey={(semitone) => {
          recorder.releaseKey(pitchKey(semitone));
        }}
      />
      <ExtraKeys
        keys={extraKeys}
        heldKeys={held}
        label={api.text.find('otherKeys')}
        hertzWords={api.text.find('hertzKey')}
        musicKey={musicKey}
        pressKey={recorder.pressKey}
        releaseKey={recorder.releaseKey}
      />
    </>
  );
}

type StatusParts = {
  noteCount: number;
  isPlaying: boolean;
  countIn: number | undefined;
  isMade: boolean;
};

// The words at the foot: Playing while it plays, the count-in, that the blocks are made, else how many notes are recorded, else how to start.
function statusWords(
  api: PluginApi,
  { noteCount, isPlaying, countIn, isMade }: StatusParts,
): string {
  if (isPlaying) return api.text.find('playing');
  if (countIn !== undefined) return api.text.find('countIn').replace('{count}', String(countIn));
  if (isMade) return api.text.find('made');
  if (noteCount === 0) return api.text.find('hint');
  if (noteCount === 1) return api.text.find('oneNote');
  return api.text.find('notes').replace('{count}', String(noteCount));
}

type Keyboard = ReturnType<typeof useKeyboardTool>;

function KeyboardBody({ api, keyboard }: { api: PluginApi; keyboard: Keyboard }): ReactNode {
  const { notes, recorder, metronome } = keyboard;
  return (
    <div className="rbs-tool-recipe-body music-keyboard-body">
      <KeyboardSettings
        {...keyboard}
        api={api}
        midiState={keyboard.midi.state}
        connectMidi={() => void keyboard.midi.connect()}
        isMetronomeOn={metronome.isOn}
        toggleMetronome={metronome.toggle}
      />
      {keyboard.isAddingKey && (
        <AddKeyForm api={api} octave={keyboard.octave} addKey={notes.addKey} />
      )}
      <ShownKeys
        api={api}
        extraKeys={keyboard.extraKeys}
        pianoKeys={keyboard.pianoKeys}
        recorder={recorder}
      />
      <RecordedNotes api={api} notes={notes.notes} edit={notes.edit} />
    </div>
  );
}

/** The Music Keyboard tool: play keys on screen, on the computer keys or on a MIDI keyboard, and record them into note blocks. */
export function KeyboardView({ api, toolWindow }: ToolProps): ReactNode {
  const keyboard = useKeyboardTool(api, toolWindow);
  const { notes, playback } = keyboard;
  const hasNotes = notes.notes.length > 0;
  // The made words stay until the number of recorded notes changes.
  const [madeCount, setMadeCount] = useState<number>();
  const make = () => {
    makeKeyboardBlocks(api, keyboard.recording, toolWindow.openedFrom);
    toolWindow.setUnsavedWork(false);
    setMadeCount(notes.notes.length);
  };
  const status = {
    noteCount: notes.notes.length,
    isPlaying: playback.isPlaying,
    countIn: keyboard.metronome.countIn,
    isMade: madeCount === notes.notes.length,
  };
  return (
    <div tabIndex={0} className="rbs-tool-recipe music-keyboard" {...keyboard.computerKeys}>
      <ToolActions
        main={playAction(api, playback, hasNotes)}
        others={[notesAction(api, 'makeBlocks', hasNotes, make)]}
        more={{
          label: api.text.find('more'),
          items: [notesAction(api, 'clear', hasNotes, notes.clear)],
        }}
      />
      <KeyboardBody api={api} keyboard={keyboard} />
      <ToolStatusLine words={statusWords(api, status)} />
    </div>
  );
}
