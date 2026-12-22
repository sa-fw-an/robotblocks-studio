import { useEffect, useRef, useState } from 'react';
import type { EditStep, PlainValue, PluginApi, ToolWindow } from '@rbs/plugin-api';
import { addRest, changeKeys } from './note-edits';
import { recordNotes } from './recording';
import type { RecordedNote } from './recording';
import { madeBlocksOf, restoreAddedKeys, restoreNotes, workToSave } from './saved-notes';
import type { KeyboardWork } from './saved-notes';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';
import { useRecorder } from './use-recorder';
import { useReplaceNote } from './use-replace-note';

// A key already added is not added twice.
function withKey(addedKeys: readonly ToolKey[], key: ToolKey): ToolKey[] {
  return addedKeys.some((added) => keyId(added) === keyId(key))
    ? [...addedKeys]
    : [...addedKeys, key];
}

/** A change to the note table, like splitting one note. */
export type NotesEdit = (notes: readonly RecordedNote[]) => RecordedNote[];

/** How the notes are read and played: the tempo, the instrument heard, and the one picked in the tool, if any. */
export type NotesSound = { bpm: number; instrument: string; picked: string | undefined };

// Saves the work each time it changes. Opening the tool is no change, so it saves nothing.
function useSavedWork(toolWindow: ToolWindow, work: Omit<KeyboardWork, 'made'>) {
  const [made, setMade] = useState<PlainValue | undefined>(() =>
    madeBlocksOf(toolWindow.savedWork),
  );
  const workNow = workToSave({ ...work, made });
  const workText = JSON.stringify(workNow);
  const savedText = useRef(workText);
  useEffect(() => {
    if (savedText.current === workText) return;
    savedText.current = workText;
    toolWindow.saveWork(workNow);
  }, [workText]);
  const keepMade = (ids: PlainValue, step: EditStep) => {
    const withMade = workToSave({ ...work, made: ids });
    savedText.current = JSON.stringify(withMade);
    setMade(ids);
    toolWindow.saveWork(withMade, step);
  };
  return { made, keepMade };
}

/** The notes shown: those kept from the last edit of the table, then those played since, read at the tempo; and the keys added in the tool. */
export function useKeyboardNotes(api: PluginApi, toolWindow: ToolWindow, sound: NotesSound) {
  // The project keeps the notes for the tool block, so opening it again from that block brings them back.
  const [kept, setKept] = useState<RecordedNote[]>(() => restoreNotes(toolWindow.savedWork));
  // Keys added in the tool are kept with the notes, as the notes may use them.
  const [addedKeys, setAddedKeys] = useState(() => restoreAddedKeys(toolWindow.savedWork));
  const recorder = useRecorder(api, sound.instrument);
  // Every note stays as it is shown now, so later presses add after them.
  const keepNotes = (notes: readonly RecordedNote[]) => {
    setKept([...notes]);
    recorder.forget();
  };
  const played = recordNotes(recorder.presses, sound.bpm);
  const replace = useReplaceNote({ notes: kept, played, recorder, keepNotes });
  const notes = replace.index === undefined ? [...kept, ...played] : kept;
  const { made, keepMade } = useSavedWork(toolWindow, {
    ...{ notes, addedKeys, bpm: sound.bpm },
    instrument: sound.picked,
  });
  const edit = (change: NotesEdit) => {
    keepNotes(change(notes));
    replace.cancel();
  };
  return {
    ...{ recorder, notes, addedKeys, replace, made, keepMade, edit },
    addKey: (key: ToolKey) => {
      setAddedKeys(withKey(addedKeys, key));
    },
    // Adds a rest, or makes the note picked for new keys a rest.
    rest: () => {
      const { index } = replace;
      edit(index === undefined ? addRest : (now) => changeKeys(now, index, []));
    },
    clear: () => {
      edit(() => []);
    },
  };
}
