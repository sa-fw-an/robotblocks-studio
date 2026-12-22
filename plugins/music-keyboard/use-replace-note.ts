import { useEffect, useState } from 'react';
import { changeKeys } from './note-edits';
import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';
import type { useRecorder } from './use-recorder';

/** The note whose keys the next press replaces, and what starts and stops that. */
export type Replace = {
  index: number | undefined;
  toggle: (index: number) => void;
  cancel: () => void;
};

type ReplaceParts = {
  notes: readonly RecordedNote[];
  // The notes played since, which go after them when no note is picked.
  played: readonly RecordedNote[];
  recorder: ReturnType<typeof useRecorder>;
  keepNotes: (notes: readonly RecordedNote[]) => void;
};

/** While a recorded note is picked, the next key or chord played becomes its keys, instead of a new note. */
export function useReplaceNote({ notes, played, recorder, keepNotes }: ReplaceParts): Replace {
  const [index, setIndex] = useState<number>();
  const { presses, heldKeys } = recorder;
  useEffect(() => {
    // A chord is done once all its keys are let go.
    if (index === undefined || presses.length === 0 || heldKeys.length > 0) return;
    const keys: ToolKey[] = presses.map((press) => press.key);
    keepNotes(changeKeys(notes, index, keys));
    setIndex(undefined);
  }, [index, presses, heldKeys]);
  return {
    index,
    toggle: (picked) => {
      keepNotes(index === undefined ? [...notes, ...played] : notes);
      setIndex(picked === index ? undefined : picked);
    },
    cancel: () => {
      setIndex(undefined);
    },
  };
}
