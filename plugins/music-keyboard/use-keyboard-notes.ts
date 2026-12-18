import { useEffect, useRef, useState } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import { recordNotes } from './recording';
import type { RecordedNote } from './recording';
import { restoreAddedKeys, restoreNotes, workToSave } from './saved-notes';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';
import { useRecorder } from './use-recorder';

// A key already added is not added twice.
function withKey(addedKeys: readonly ToolKey[], key: ToolKey): ToolKey[] {
  return addedKeys.some((added) => keyId(added) === keyId(key))
    ? [...addedKeys]
    : [...addedKeys, key];
}

/** A change to the note table, like splitting one note. */
export type NotesEdit = (notes: readonly RecordedNote[]) => RecordedNote[];

/** The notes shown: those kept from the last edit of the table, then those played since, read at the tempo; and the keys added in the tool. */
export function useKeyboardNotes(
  api: PluginApi,
  toolWindow: ToolWindow,
  bpm: number,
  instrument: string | undefined,
) {
  // The window keeps the notes for its tool block, so opening it again from that block brings them back.
  const [kept, setKept] = useState<RecordedNote[]>(() => restoreNotes(toolWindow.savedWork));
  // Keys added in the tool are kept with the notes, as the notes may use them.
  const [addedKeys, setAddedKeys] = useState(() => restoreAddedKeys(toolWindow.savedWork));
  // Told from the press itself, not an effect: the App hands over a new toolWindow each time it draws.
  const recorder = useRecorder(api, instrument, () => {
    toolWindow.setUnsavedWork(true);
  });
  const notes = [...kept, ...recordNotes(recorder.presses, bpm)];
  // Opening the tool is no change, and only the newest 20 kept works stay, so only a change is saved.
  const isOpening = useRef(true);
  useEffect(() => {
    if (isOpening.current) {
      isOpening.current = false;
      return;
    }
    toolWindow.saveWork(workToSave(notes, addedKeys));
  }, [kept, recorder.presses, bpm, addedKeys]);
  return {
    recorder,
    notes,
    addedKeys,
    addKey: (key: ToolKey) => {
      setAddedKeys(withKey(addedKeys, key));
    },
    // An edit keeps every note as it is shown now, so later presses add after them.
    edit: (change: NotesEdit) => {
      const edited = change(notes);
      setKept(edited);
      recorder.forget();
      toolWindow.setUnsavedWork(edited.length > 0);
    },
    clear: () => {
      setKept([]);
      recorder.forget();
      toolWindow.setUnsavedWork(false);
    },
  };
}
