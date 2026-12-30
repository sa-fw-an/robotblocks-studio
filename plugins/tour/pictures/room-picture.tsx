import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import { ToolHeaderPicture } from './panel-pictures';
import { IGNORE, PictureButton, word } from './window-parts';
import type { Find } from './window-parts';

const PEOPLE = ['firstPerson', 'secondPerson'];

/** The Live room tool with two people in the room. */
export function RoomPicture({ find }: { find: Find }): ReactNode {
  const copyLink = {
    name: 'copy',
    label: word(find, 'copyLink'),
    icon: 'copy' as const,
    act: IGNORE,
  };
  return (
    <div className="rbs-tool-window tour-window tour-room">
      <ToolHeaderPicture find={find} icon="addPerson" titleWords="room" lineWords="roomAbout">
        <PictureButton find={find} icon="close" words="toolWindow.close" />
      </ToolHeaderPicture>
      <div className="rbs-tool-body tour-window-body">
        <ToolActions main={copyLink} />
        <ul className="tour-people">
          {PEOPLE.map((person) => (
            <li key={person}>
              <Icon name="people" />
              {word(find, person)}
            </li>
          ))}
        </ul>
        <ToolStatusLine words={word(find, 'roomStatus')} />
      </div>
    </div>
  );
}
