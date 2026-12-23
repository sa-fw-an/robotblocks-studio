import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import { stopWaiting } from '../door';
import type { RoomState } from '../room-state';

/** While the host has not answered: says so, with a way to stop waiting. */
export function WaitingView({ state }: { state: RoomState }): ReactNode {
  const find = (key: string) => state.api.text.find(key);
  const cancel = () => {
    stopWaiting(state);
  };
  return (
    <>
      <ToolActions main={{ name: 'cancel', label: find('cancel'), act: cancel }} />
      <div className="rbs-tool-recipe-body rooms-form">
        <p>{find('waitingAbout')}</p>
      </div>
      <ToolStatusLine words={find('waiting')} />
    </>
  );
}
