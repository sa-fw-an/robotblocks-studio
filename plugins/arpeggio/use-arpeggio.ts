import { useEffect, useRef, useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { readArpeggioSetup } from './arpeggio-blocks';
import type { Marks } from './marks';
import { soundOf, toggleMark } from './marks';
import { marksToSave, restoreMarks } from './saved-marks';
import { playSound, useArpeggioPlayer } from './use-arpeggio-player';

/** The grid the tool shows: the notes and steps from its tool block, each step's mark, and the player. */
export function useArpeggio({ api, toolWindow }: ToolProps) {
  const [setup] = useState(() => readArpeggioSetup(api, toolWindow.openedFrom));
  // The window keeps the marks for its tool block, so opening it again from that block brings them back.
  const [marks, setMarks] = useState<Marks>(
    () =>
      restoreMarks(toolWindow.savedWork, setup.columnCount) ??
      Array.from({ length: setup.columnCount }, () => undefined),
  );
  // Opening the tool is no change, and only the newest 20 kept works stay, so only a change is saved.
  const isOpening = useRef(true);
  useEffect(() => {
    if (isOpening.current) {
      isOpening.current = false;
      return;
    }
    toolWindow.saveWork(marksToSave(marks));
  }, [marks]);
  const player = useArpeggioPlayer(api);
  const change = (changed: Marks) => {
    setMarks(changed);
    toolWindow.setUnsavedWork(true);
  };
  // A new mark plays the first note moved up to it.
  const toggle = (step: number, semitones: number) => {
    const changed = toggleMark(marks, step, semitones);
    change(changed);
    const [firstNote] = setup.notes;
    const mark = changed[step];
    if (mark !== undefined && firstNote !== undefined) playSound(api, soundOf(firstNote, mark));
  };
  return { notes: setup.notes, marks, change, toggle, player };
}
