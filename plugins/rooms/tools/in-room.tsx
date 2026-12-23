import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import type { Member } from '../read-answers';
import { linkToRoom } from '../room-link';
import type { RoomShown, RoomState } from '../room-state';

type InRoomProps = { state: RoomState; shown: Extract<RoomShown, { kind: 'in' }> };

/** The action that copies the room's link. It says so once it has. */
export function useCopyLink(api: PluginApi, shown: RoomShown): ToolAction {
  const link = shown.kind === 'in' ? linkToRoom(shown.room) : '';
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

/** The room's link in a box, so it can be copied by hand where the browser refuses. */
function RoomLink({ api, room }: { api: PluginApi; room: string }): ReactNode {
  return (
    <label className="rbs-tool-field">
      {api.text.find('linkLabel')}
      <input
        readOnly
        value={linkToRoom(room)}
        onFocus={(event) => {
          event.target.select();
        }}
      />
    </label>
  );
}

type PersonProps = { state: RoomState; person: Member; isMe: boolean; block: string | undefined };

/** One person, with a button to the block they changed last while it is still in the project. */
function Person({ state, person, isMe, block }: PersonProps): ReactNode {
  const { api } = state;
  const isThere = block !== undefined && api.program.read().blocks[block] !== undefined;
  return (
    <li className="rooms-person">
      <span className="rooms-name">{person.name}</span>
      {isMe && <span className="rooms-me">{api.text.find('you')}</span>}
      {!isMe && isThere && (
        <button
          type="button"
          className="rbs-tool-quiet"
          aria-label={`${api.text.find('showBlock')}: ${person.name}`}
          onClick={() => {
            api.tools.showBlock(block);
          }}
        >
          {api.text.find('showBlock')}
        </button>
      )}
    </li>
  );
}

/** In a room: its link, and who is here. */
export function InRoom({ state, shown }: InRoomProps): ReactNode {
  const { api } = state;
  return (
    <>
      <div className="rbs-tool-recipe-body rooms-body">
        <RoomLink api={api} room={shown.room} />
        <ul className="rooms-people" aria-label={api.text.find('people')}>
          {shown.members.map((person) => (
            <Person
              key={person.member}
              state={state}
              person={person}
              isMe={person.member === shown.me}
              block={shown.blocks[person.member]}
            />
          ))}
        </ul>
      </div>
      <ToolStatusLine
        words={api.text.find(shown.isLive ? 'live' : 'lost')}
        isProblem={!shown.isLive}
      />
    </>
  );
}
