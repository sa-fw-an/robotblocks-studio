import { useState } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { readArpeggioSetup } from './arpeggio-blocks';
import type { Marks } from './marks';
import { soundOf, toggleMark } from './marks';
import { marksToSave, restoreMarks } from './saved-marks';
import { playSound, useArpeggioPlayer } from './use-arpeggio-player';

/** The grid the tool shows: the notes and steps from its tool block, each step's mark, the player, and whether Save made an action since the last change. */
export function useArpeggio({ api, toolWindow }: ToolProps) {
  const [setup] = useState(() => readArpeggioSetup(api, toolWindow.openedFrom));
  // The window keeps the marks for its tool block, so opening it again from that block brings them back.
  const [marks, setMarks] = useState<Marks>(
    () =>
      restoreMarks(toolWindow.savedWork, setup.columnCount) ??
      Array.from({ length: setup.columnCount }, () => undefined),
  );
  const player = useArpeggioPlayer(api);
  const [isMade, setIsMade] = useState(false);
  // Only a change is kept: opening the tool is none, and only the newest 20 kept works stay.
  const change = (changed: Marks) => {
    setMarks(changed);
    setIsMade(false);
    toolWindow.saveWork(marksToSave(changed));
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
  return { notes: setup.notes, marks, change, toggle, player, isMade, setIsMade };
}
