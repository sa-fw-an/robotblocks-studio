import { Dropdown, Icon } from '@rbs/plugin-api';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { findAction, listActions } from '../song-blocks';
import { addPartToSong } from './box-actions';
import type { Timeline } from './use-timeline';

// No action has an empty name, so it stands for a new one.
const NEW_PART = '';

/** Picks a new part or one the project has, and adds it to the song. */
export function AddPart({ timeline }: { timeline: Timeline }): ReactNode {
  const { api, project } = timeline;
  const [picked, setPicked] = useState(NEW_PART);
  // The action may be renamed or deleted after it was picked.
  const isThere = findAction(project, picked) !== undefined;
  const options = [
    { value: NEW_PART, label: api.text.find('add.newPart') },
    ...listActions(project).map(({ name }) => ({ value: name, label: name })),
  ];
  return (
    <div className="song-timeline-add">
      <Dropdown
        label={api.text.find('add.which')}
        options={options}
        value={isThere ? picked : NEW_PART}
        onChange={setPicked}
      />
      <button
        type="button"
        className="song-timeline-button"
        onClick={() => {
          addPartToSong(timeline, isThere ? picked : undefined);
        }}
      >
        <Icon name="plus" />
        {api.text.find('add.add')}
      </button>
    </div>
  );
}
