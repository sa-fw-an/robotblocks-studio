import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { AppStorage } from '../storage';
import { fillWords } from './language-files';
import { SharedSpaceItems } from './PieceView';
import type { PieceParts } from './PieceView';
import type { PlacedPiece } from './piece-order';
import type { RunSource } from './run-source';
import { useSaveState } from './use-save-state';

type StatusBarProps = {
  run: RunSource;
  storage: AppStorage;
  pieces: PlacedPiece[];
  parts: PieceParts;
  hiddenProblem: ReactNode;
};

const SAVE_STATE_ORDER = 100;
const RUN_STATUS_ORDER = 200;
const SEED_ORDER = 300;
const HIDDEN_PROBLEM_ORDER = 400;

/** The thin line at the bottom: save state, run status, the seed of the last run, a hidden problem, then plugin items (09 §3.3). */
export function StatusBar(props: StatusBarProps): ReactNode {
  const { run, storage, pieces, parts } = props;
  const { findText } = parts;
  const saveState = useSaveState(storage);
  const { status, seed } = useSyncExternalStore(run.subscribe, run.read);
  const builtIns = [
    {
      order: SAVE_STATE_ORDER,
      name: 'saveState',
      view: saveState === undefined ? null : findText(`window.saveState.${saveState}`),
    },
    { order: RUN_STATUS_ORDER, name: 'runStatus', view: findText(`window.runStatus.${status}`) },
    {
      order: SEED_ORDER,
      name: 'seed',
      view: seed === undefined ? null : fillWords(findText('window.seed'), { seed }),
    },
    { order: HIDDEN_PROBLEM_ORDER, name: 'hiddenProblem', view: props.hiddenProblem },
  ];
  return (
    <footer
      className="rbs-status-bar"
      data-rbs-target="status.bar"
      aria-label={findText('window.spaces.status')}
      data-space
      tabIndex={-1}
    >
      <SharedSpaceItems builtIns={builtIns} pieces={pieces} parts={parts} />
    </footer>
  );
}
