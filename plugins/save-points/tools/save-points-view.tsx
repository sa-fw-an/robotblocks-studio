import '../save-points.css';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { MAX_SAVE_POINTS } from '../save-point';
import type { SavePoint } from '../save-point';
import {
  addSavePoint,
  deleteSavePoint,
  findSavePointsState,
  listenToSavePoints,
  loadSavePoints,
  renameSavePoint,
  restoreFrom,
} from '../save-points-state';
import type { SavePointsState, ShownSavePoints } from '../save-points-state';
import { DeleteDialog, NameDialog } from './save-point-dialogs';
import { SavePointRow, timeWords } from './save-point-row';

// The dialog open now, if any, and the save point it is about.
type OpenDialog =
  | { kind: 'make'; name: string }
  | { kind: 'rename'; savePoint: SavePoint }
  | { kind: 'delete'; savePoint: SavePoint };

// A full disk or a closed database can stop any write; the user hears it, and the list stays as it was.
function tellIfStorageFails(api: PluginApi, writing: Promise<void>, doneKey: string): void {
  writing.then(
    () => {
      api.announce(doneKey);
    },
    () => {
      api.notify('storageFailed', { kind: 'error' });
    },
  );
}

async function restore(state: SavePointsState, savePoint: SavePoint): Promise<void> {
  const { api } = state;
  const isRestored = await restoreFrom(state, savePoint).catch(() => undefined);
  if (isRestored === undefined) api.notify('restoreFailed', { kind: 'error' });
  else if (isRestored) api.notify('restored', { kind: 'success' });
  else api.notify('tooOld', { kind: 'warning' });
}

type DialogProps = { state: SavePointsState; dialog: OpenDialog; close: () => void };

function SavePointDialog({ state, dialog, close }: DialogProps): ReactNode {
  const { api } = state;
  if (dialog.kind === 'make') {
    const done = (name: string) => {
      close();
      tellIfStorageFails(api, addSavePoint(state, name), 'made');
    };
    const title = api.text.find('make');
    return <NameDialog api={api} title={title} name={dialog.name} done={done} cancel={close} />;
  }
  const { id, name } = dialog.savePoint;
  if (dialog.kind === 'rename') {
    const done = (newName: string) => {
      close();
      tellIfStorageFails(api, renameSavePoint(state, id, newName), 'renamed');
    };
    const title = api.text.find('renameTitle');
    return <NameDialog api={api} title={title} name={name} done={done} cancel={close} />;
  }
  const done = () => {
    close();
    tellIfStorageFails(api, deleteSavePoint(state, id), 'deleted');
  };
  return <DeleteDialog api={api} name={name} done={done} cancel={close} />;
}

type ListProps = {
  state: SavePointsState;
  shown: ShownSavePoints;
  openDialog: (dialog: OpenDialog) => void;
};

function SavePointList({ state, shown, openDialog }: ListProps): ReactNode {
  const { api } = state;
  if (shown.status !== 'ready') return <p>{api.text.find(shown.status)}</p>;
  if (shown.savePoints.length === 0) return <p>{api.text.find('empty')}</p>;
  return (
    <ul className="save-points-list rbs-tool-box" aria-label={api.text.find('listLabel')}>
      {shown.savePoints.map((savePoint) => (
        <SavePointRow
          key={savePoint.id}
          api={api}
          savePoint={savePoint}
          restore={() => void restore(state, savePoint)}
          rename={() => {
            openDialog({ kind: 'rename', savePoint });
          }}
          remove={() => {
            openDialog({ kind: 'delete', savePoint });
          }}
        />
      ))}
    </ul>
  );
}

/** The Save points tool: make a save point of the project, and restore, rename or delete the ones kept. */
export function SavePointsView({ api }: ToolProps): ReactNode {
  const state = findSavePointsState(api);
  const [dialog, setDialog] = useState<OpenDialog>();
  const shown = useSyncExternalStore(
    (listener) => listenToSavePoints(state, listener),
    () => state.shown,
  );
  useEffect(() => {
    void loadSavePoints(state);
  }, [state]);
  const limit = api.text.find('limit').replace('{count}', String(MAX_SAVE_POINTS));
  return (
    <div className="rbs-tool-stack">
      <div className="rbs-tool-row">
        <button
          type="button"
          className="rbs-tool-main"
          disabled={shown.status !== 'ready'}
          onClick={() => {
            setDialog({ kind: 'make', name: timeWords(new Date()) });
          }}
        >
          {api.text.find('make')}
        </button>
      </div>
      <SavePointList state={state} shown={shown} openDialog={setDialog} />
      <p className="save-points-limit">{limit}</p>
      {dialog !== undefined && (
        <SavePointDialog
          state={state}
          dialog={dialog}
          close={() => {
            setDialog(undefined);
          }}
        />
      )}
    </div>
  );
}
