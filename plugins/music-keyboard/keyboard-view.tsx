import type { ReactNode } from 'react';
import { useState, useSyncExternalStore } from 'react';
import { showMade, ToolActions, ToolStatusLine, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { AddKeyForm } from './add-key-form';
import { ExtraKeys } from './extra-keys';
import { notesAction, playAction, writeKeyboardStep } from './keyboard-actions';
import { KeyboardSettings } from './keyboard-settings';
import './music-keyboard.css';
import { PianoKeys } from './piano-keys';
import { RecordedNotes } from './recorded-notes';
import { useKeyboardTool } from './use-keyboard-tool';

type Keyboard = ReturnType<typeof useKeyboardTool>;

/** The piano keys, then the tool block's hertz and drum keys. */
function ShownKeys({ api, keyboard }: { api: PluginApi; keyboard: Keyboard }): ReactNode {
  const { heldKeys, hands } = keyboard;
  const musicKey = api.services.get<MusicKeyService>('music.key');
  // The key names draw again as soon as the project's key changes.
  useSyncExternalStore(musicKey.listenToKeyChanges, musicKey.spellingNow);
  return (
    <>
      <PianoKeys
        keys={keyboard.pianoKeys}
        heldKeys={heldKeys.flatMap((key) => (key.kind === 'pitch' ? [key.semitone] : []))}
        label={api.text.find('keys')}
        musicKey={musicKey}
        hands={hands}
      />
      <ExtraKeys
        keys={keyboard.extraKeys}
        heldKeys={heldKeys}
        label={api.text.find('otherKeys')}
        hertzWords={api.text.find('hertzKey')}
        musicKey={musicKey}
        hands={hands}
      />
    </>
  );
}

// What the last Make blocks did, and the recording it wrote, as text: any change to it takes the words away.
type Made = { words: 'made' | 'updated'; recordingText: string };

// The words at the foot: Playing while it plays, the count-in, the note picked for new keys, that the blocks are made, else how many notes are recorded, else how to start.
function statusWords(api: PluginApi, keyboard: Keyboard, made: Made | undefined): string {
  const { countIn } = keyboard.metronome;
  const { notes, replace } = keyboard.notes;
  const find = (key: string) => api.text.find(key);
  if (keyboard.playback.isPlaying) return find('playing');
  if (countIn !== undefined) return find('countIn').replace('{count}', String(countIn));
  if (replace.index !== undefined)
    return find('replaceHint').replace('{number}', String(replace.index + 1));
  if (made?.recordingText === JSON.stringify(keyboard.recording)) return find(made.words);
  if (notes.length === 0) return find('hint');
  if (notes.length === 1) return find('oneNote');
  return find('notes').replace('{count}', String(notes.length));
}

function KeyboardBody({ api, keyboard }: { api: PluginApi; keyboard: Keyboard }): ReactNode {
  const { notes, metronome } = keyboard;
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
      <ShownKeys api={api} keyboard={keyboard} />
      <RecordedNotes api={api} notes={notes.notes} edit={notes.edit} replace={notes.replace} />
    </div>
  );
}

// Make blocks, or Update blocks while the ones the tool made are still there.
function useMakeBlocks({ api, toolWindow }: ToolProps, { notes, recording }: Keyboard) {
  // Those blocks may be deleted while the tool is open.
  useRedrawOnProjectChange(api);
  const [made, setMade] = useState<Made>();
  const tools = api.services.get<ToolsService>('tools');
  const isUpdate = tools.stillMade(api.program.read(), notes.made).length > 0;
  const make = () => {
    const written = writeKeyboardStep(api, recording, notes.made, toolWindow.openedFrom);
    notes.keepMade(written.made, written.step);
    showMade(api, written.made);
    setMade({ words: isUpdate ? 'updated' : 'made', recordingText: JSON.stringify(recording) });
  };
  return { made, isUpdate, make };
}

/** The Music Keyboard tool: play keys on screen, on the computer keys or on a MIDI keyboard, and record them into note blocks. */
export function KeyboardView({ api, toolWindow }: ToolProps): ReactNode {
  const keyboard = useKeyboardTool(api, toolWindow);
  const { notes, playback } = keyboard;
  const { made, isUpdate, make } = useMakeBlocks({ api, toolWindow }, keyboard);
  const hasNotes = notes.notes.length > 0;
  return (
    <div
      tabIndex={-1}
      data-tool-keys
      className="rbs-tool-recipe music-keyboard"
      {...keyboard.computerKeys}
    >
      <ToolActions
        main={playAction(api, playback, hasNotes)}
        others={[notesAction(api, isUpdate ? 'updateBlocks' : 'makeBlocks', hasNotes, make)]}
        more={{
          label: api.text.find('more'),
          items: [notesAction(api, 'clear', hasNotes, notes.clear)],
        }}
      />
      <KeyboardBody api={api} keyboard={keyboard} />
      <ToolStatusLine words={statusWords(api, keyboard, made)} />
    </div>
  );
}
