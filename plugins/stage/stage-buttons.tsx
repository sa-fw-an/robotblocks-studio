import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { DialogBox, Dropdown, IconButton } from '@rbs/plugin-api';
import type { PieceProps } from '@rbs/plugin-api';
import { setAskingToClear, useAskingToClear } from './clear-question';
import { chooseGrid, gridMenuOptions, shownGridName } from './grid-menu';
import { clearFromButton, findStage } from './stage-booking';
import { listenToPicture } from './stage-picture';

/** The stage window's Grid button: a menu of every grid, with the one on the stage ticked. */
export function GridButton({ api }: PieceProps): ReactNode {
  const stage = findStage(api);
  const shown = useSyncExternalStore(
    (changed) => listenToPicture(stage.picture, changed),
    () => shownGridName(stage),
  );
  return (
    <Dropdown
      label={api.text.find('buttons.grid')}
      icon="grid"
      options={gridMenuOptions(api, stage)}
      value={shown}
      onChange={(name) => {
        chooseGrid(stage, name);
      }}
    />
  );
}

// "Clear the stage?", which says the program stops first while one runs.
function ClearQuestion({ api, close }: PieceProps & { close: () => void }): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <DialogBox
      role="alertdialog"
      title={find('buttons.clearTitle')}
      isDestructive
      confirm={{
        words: find('buttons.clearConfirm'),
        press: () => {
          close();
          clearFromButton(api);
        },
      }}
      cancel={{ words: find('buttons.cancel'), press: close }}
    >
      <p>{find('buttons.clearWords')}</p>
      {api.engine.status() !== 'stopped' && <p>{find('buttons.clearStops')}</p>}
    </DialogBox>
  );
}

/** The stage window's Clear button, which Alt+E presses too. It asks first, because a kept drawing can't come back. */
export function ClearButton({ api }: PieceProps): ReactNode {
  const isAsking = useAskingToClear(api);
  return (
    <>
      <IconButton
        icon="eraser"
        label={api.text.find('buttons.clear')}
        onClick={() => {
          setAskingToClear(api, true);
        }}
      />
      {isAsking && (
        <ClearQuestion
          api={api}
          close={() => {
            setAskingToClear(api, false);
          }}
        />
      )}
    </>
  );
}
