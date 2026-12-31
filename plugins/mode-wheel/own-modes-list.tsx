import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { LONGEST_NAME, addOwnMode } from './own-modes';
import type { OwnMode } from './own-modes';
import type { WheelMode } from './wheel-tunings';

type OwnModesProps = {
  api: PluginApi;
  mode: WheelMode;
  ownModes: readonly OwnMode[];
  // The saved mode the wheel shows now.
  shown: OwnMode | undefined;
  name: string;
  setName: (name: string) => void;
  change: (ownModes: OwnMode[]) => void;
  load: (own: OwnMode) => void;
};

// The name, for Make blocks too, and the button that saves the wheel's mode under it.
function SaveRow({ api, mode, ownModes, name, setName, change }: OwnModesProps): ReactNode {
  const trimmed = name.trim().slice(0, LONGEST_NAME);
  const isTaken = ownModes.some((own) => own.name === trimmed);
  return (
    <form
      className="rbs-tool-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed !== '') change(addOwnMode(ownModes, { ...mode, name: trimmed }));
      }}
    >
      <label className="rbs-tool-field">
        {api.text.find('name')}
        <input
          value={name}
          maxLength={LONGEST_NAME}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </label>
      <button type="submit" disabled={trimmed === ''}>
        {api.text.find(isTaken ? 'replaceOwn' : 'saveOwn')}
      </button>
    </form>
  );
}

function OwnModeRow(props: OwnModesProps & { own: OwnMode; remove: () => void }): ReactNode {
  const { api, own, shown } = props;
  return (
    <li>
      <button
        type="button"
        className="mode-wheel-own-name"
        aria-pressed={own === shown}
        onClick={() => {
          props.load(own);
        }}
      >
        {own.name}
      </button>
      <button
        type="button"
        className="rbs-icon-button"
        aria-label={api.text.find('deleteOwn').replace('{name}', () => own.name)}
        onClick={props.remove}
      >
        <Icon name="trash" />
      </button>
    </li>
  );
}

type DeletedProps = { api: PluginApi; name: string; putBack: () => void };

function DeletedMode({ api, name, putBack }: DeletedProps): ReactNode {
  return (
    <p className="mode-wheel-deleted">
      <span role="status">{api.text.find('deletedOwn').replace('{name}', () => name)}</span>
      <button type="button" onClick={putBack}>
        {api.text.find('putBack')}
      </button>
    </p>
  );
}

/** The modes a person saved: name and save the wheel's mode, pick one again, or delete one and put it back. */
export function OwnModes(props: OwnModesProps): ReactNode {
  const { api, ownModes, change } = props;
  const [deleted, setDeleted] = useState<OwnMode>();
  // A newer mode with the deleted one's name must not be replaced.
  const canPutBack = !ownModes.some((own) => own.name === deleted?.name);
  const heading = api.text.find('ownModes');
  return (
    <section className="rbs-tool-section">
      <h3 className="rbs-tool-heading">{heading}</h3>
      <SaveRow {...props} />
      {ownModes.length === 0 && <p className="mode-wheel-hint">{api.text.find('noOwn')}</p>}
      <ul className="rbs-tool-choices mode-wheel-own" aria-label={heading}>
        {ownModes.map((own) => (
          <OwnModeRow
            key={own.name}
            {...props}
            own={own}
            remove={() => {
              change(ownModes.filter((other) => other !== own));
              setDeleted(own);
            }}
          />
        ))}
      </ul>
      {deleted !== undefined && canPutBack && (
        <DeletedMode
          api={api}
          name={deleted.name}
          putBack={() => {
            change(addOwnMode(ownModes, deleted));
            setDeleted(undefined);
          }}
        />
      )}
    </section>
  );
}
