import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import type { QrCodeService } from '../../qr-code/services';
import { setHidingPeople } from '../draw-people';
import { leaveRoom } from '../room-actions';
import { linkToRoom } from '../room-link';
import type { RoomShown, RoomState } from '../room-state';
import { AskerList, PeopleList } from './people-lists';
import { RoomAccess } from './room-access';

type InRoomProps = { state: RoomState; shown: Extract<RoomShown, { kind: 'in' }> };

/** The action that copies the room's link. It says so once it has. */
function useCopyLink(api: PluginApi, room: string): ToolAction {
  const link = linkToRoom(room);
  const [copied, setCopied] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
      api.announce('linkCopied');
    } catch {
      // The browser refused: the box in the tool holds the link.
      setCopied('');
    }
  };
  const isCopied = copied === link;
  return {
    name: 'copy',
    label: api.text.find(isCopied ? 'linkCopied' : 'copyLink'),
    icon: isCopied ? 'check' : 'copy',
    act: () => void copy(),
  };
}

// Shows the same link as Copy link does, so whoever scans it still needs the password, or to be let in.
function qrCodeAction(api: PluginApi, room: string): ToolAction {
  const act = () => {
    api.services
      .get<QrCodeService>('qr-code')
      .show({ link: linkToRoom(room), title: api.text.find('linkLabel') });
  };
  return { name: 'qrCode', label: api.text.find('showQrCode'), icon: 'qrCode', act };
}

/** The room's link in a box, so it can be copied by hand where the browser refuses. */
function RoomLink({ api, room }: { api: PluginApi; room: string }): ReactNode {
  return (
    <label className="rbs-tool-field">
      {api.text.find('linkLabel')}
      <input
        readOnly
        dir="ltr"
        value={linkToRoom(room)}
        onFocus={(event) => {
          event.target.select();
        }}
      />
    </label>
  );
}

// Hiding the others' pointers changes only this browser: the others still see everyone.
function PeopleSwitch({ state }: { state: RoomState }): ReactNode {
  return (
    <label className="rbs-tool-row">
      <input
        type="checkbox"
        role="switch"
        checked={!state.isHidingPeople}
        onChange={(event) => {
          setHidingPeople(state, !event.target.checked);
        }}
      />
      {state.api.text.find('showPeople')}
    </label>
  );
}

function statusKey({ isLive, isOpening }: InRoomProps['shown']): string {
  if (isOpening === true) return 'busy';
  return isLive ? 'live' : 'lost';
}

/** In a room: who waits to come in, its link, who is here, and who can join. */
export function InRoom({ state, shown }: InRoomProps): ReactNode {
  const { api } = state;
  const copy = useCopyLink(api, shown.room);
  const leave = () => {
    leaveRoom(state);
  };
  return (
    <>
      <ToolActions
        main={copy}
        others={[
          qrCodeAction(api, shown.room),
          { name: 'leave', label: api.text.find('leave'), act: leave },
        ]}
      />
      <div className="rbs-tool-recipe-body rooms-body">
        <AskerList state={state} askers={shown.askers} />
        <RoomLink api={api} room={shown.room} />
        <PeopleList state={state} shown={shown} />
        <PeopleSwitch state={state} />
        <RoomAccess state={state} access={shown.access} isHost={shown.host === shown.me} />
      </div>
      <ToolStatusLine
        words={api.text.find(statusKey(shown))}
        isProblem={statusKey(shown) === 'lost'}
      />
    </>
  );
}
