import { useState } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import { recordNotes } from './recording';
import type { RecordedNote } from './recording';
import { useRecorder } from './use-recorder';

/** A change to the note table, like splitting one note. */
export type NotesEdit = (notes: readonly RecordedNote[]) => RecordedNote[];

/** The notes shown: those kept from the last edit of the table, then those played since, read at the tempo. */
export function useKeyboardNotes(
  api: PluginApi,
  toolWindow: ToolWindow,
  bpm: number,
  instrument: string | undefined,
) {
  const [kept, setKept] = useState<RecordedNote[]>([]);
  // Told from the press itself, not an effect: the App hands over a new toolWindow each time it draws.
  const recorder = useRecorder(api, instrument, () => {
    toolWindow.setUnsavedWork(true);
  });
  const notes = [...kept, ...recordNotes(recorder.presses, bpm)];
  return {
    recorder,
    notes,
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
