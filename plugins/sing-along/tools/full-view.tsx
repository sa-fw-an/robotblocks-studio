import type { KeyboardEvent, ReactNode } from 'react';
import { ToolActions, useFocusReturn } from '@rbs/plugin-api';
import type { ToolAction } from '@rbs/plugin-api';
import type { SongWordsProps } from './song-words-view';
import { useFullView } from './use-full-view';
import { WordsScreen } from './words-screen';

type FullWordsProps = {
  words: SongWordsProps;
  main: ToolAction;
  others: ToolAction[];
  status: string;
  leave: () => void;
};

/** The words filling the whole screen, with the main button, Stop while paused, and a way out. Escape leaves too. */
export function FullWords({ words, main, others, status, leave }: FullWordsProps): ReactNode {
  const find = (key: string) => words.api.text.find(key);
  useFocusReturn();
  const { dialogRef, screenRef, isRefused } = useFullView(leave);
  const leaveAction: ToolAction = {
    name: 'leave',
    label: find('leaveFull'),
    icon: 'leaveFullScreen',
    act: leave,
  };
  const leaveOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    // Escape only leaves the full screen: it must not also close the tool's window or stop the song.
    event.preventDefault();
    event.stopPropagation();
    leave();
  };
  return (
    <dialog
      ref={dialogRef}
      className="sing-along-full"
      aria-label={find('title')}
      onKeyDown={leaveOnEscape}
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
    >
      <div ref={screenRef} className="sing-along-screen">
        <ToolActions main={main} others={[...others, leaveAction]} />
        <div className="sing-along-body">
          <WordsScreen {...words} />
        </div>
        <p className="rbs-tool-status">{isRefused ? find('fullRefused') : status}</p>
      </div>
    </dialog>
  );
}
