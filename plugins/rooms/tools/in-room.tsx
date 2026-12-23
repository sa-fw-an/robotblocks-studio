import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolStatusLine } from '@rbs/plugin-api';
import type { Member } from '../read-answers';
import { leaveRoom } from '../room-actions';
import { linkToRoom } from '../room-link';
import type { RoomShown, RoomState } from '../room-state';

type InRoomProps = { state: RoomState; shown: Extract<RoomShown, { kind: 'in' }> };

/** The room's link in a box, so it can be copied by hand where the browser refuses, and a Copy button. */
function RoomLink({ state, room }: { state: RoomState; room: string }): ReactNode {
  const { api } = state;
  const link = linkToRoom(room);
  const [isCopied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      api.announce('linkCopied');
    } catch {
      // The browser refused: the box beside the button holds the link.
      setCopied(false);
    }
  };
  return (
    <div className="rooms-link">
      <label className="rbs-tool-field">
        {api.text.find('linkLabel')}
        <input
          readOnly
          value={link}
          onFocus={(event) => {
            event.target.select();
          }}
        />
      </label>
      <button type="button" className="rbs-tool-main" onClick={() => void copy()}>
        <Icon name={isCopied ? 'check' : 'copy'} />
        {api.text.find(isCopied ? 'linkCopied' : 'copyLink')}
      </button>
    </div>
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
          aria-label={api.text.find('showBlockOf').replace('{name}', person.name)}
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

/** In a room: its link, who is here, and Leave. */
export function InRoom({ state, shown }: InRoomProps): ReactNode {
  const { api } = state;
  return (
    <>
      <div className="rbs-tool-recipe-body rooms-body">
        <RoomLink state={state} room={shown.room} />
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
        <button
          type="button"
          className="rbs-tool-quiet rooms-leave"
          onClick={() => {
            leaveRoom(state);
          }}
        >
          {api.text.find('leave')}
        </button>
      </div>
      <ToolStatusLine
        words={api.text.find(shown.isLive ? 'live' : 'lost')}
        isProblem={!shown.isLive}
      />
    </>
  );
}
