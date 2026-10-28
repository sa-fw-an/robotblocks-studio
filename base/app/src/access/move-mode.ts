import type { BlockId } from '@rbs/plugin-api';
import { templateTextKey } from '../palette-list';
import type { Spot } from '../spots';
import type { AccessState, KeyboardMove } from './access-state';
import { nameBlock } from './block-words';
import type { Moving } from './edit-rules';
import { fillWords } from '../window/language-files';
import { describeSpot } from './spot-words';

function nameMoving(state: AccessState, moving: Moving): string {
  if (moving.kind === 'blocks') return nameBlock(state.reading, moving.top);
  if (moving.kind === 'template') return state.findText(templateTextKey(moving.fullName));
  return state.lookUp(moving.fullName)?.text.label ?? moving.fullName;
}

function announceSpot(state: AccessState, move: KeyboardMove): void {
  const spot = move.spots[move.index];
  if (spot === undefined) return;
  const words = describeSpot(state.reading, state.places, spot);
  // The only spot left is said to be the only choice (08 §16).
  const onlyChoice = state.findText('access.onlyChoice');
  state.announcer.announce(
    move.spots.length === 1 ? fillWords(onlyChoice, { spot: words }) : words,
  );
}

// A new block starts just after the focused block, so "adds it at the focused spot" holds (08 §13.3 "P").
function findStartIndex(spots: Spot[], focused: BlockId | undefined): number {
  const index = spots.findIndex((spot) => spot.kind === 'next' && spot.block === focused);
  return Math.max(index, 0);
}

/** Picks up blocks into move mode and says where they would drop (08 §13.3). */
export function startMove(state: AccessState, moving: Moving): void {
  const name = nameMoving(state, moving);
  const spots = state.rules.findSpots(state.project, moving);
  if (spots.length === 0) {
    state.announcer.announce(fillWords(state.findText('access.nowhereToMove'), { block: name }));
    return;
  }
  const index = findStartIndex(spots, state.view.getState().focus?.block);
  const move = { moving, spots, index };
  state.moveStore.setState({ move });
  state.announcer.announce(fillWords(state.findText('access.pickedUp'), { block: name }));
  announceSpot(state, move);
}

/** Chooses the next (1) or previous (-1) spot. At either end it stays on the last one. */
export function stepMove(state: AccessState, move: KeyboardMove, by: number): void {
  const index = Math.min(Math.max(move.index + by, 0), move.spots.length - 1);
  const moved = { ...move, index };
  state.moveStore.setState({ move: moved });
  announceSpot(state, moved);
}

/** Drops on the chosen spot as one edit step, or as none when nothing would change (08 §6.4). */
export function dropMove(state: AccessState, move: KeyboardMove): void {
  const spot = move.spots[move.index];
  state.moveStore.setState({ move: undefined });
  if (spot === undefined) return;
  const step = state.rules.makeMoveStep(state.project, move.moving, spot);
  const name = nameMoving(state, move.moving);
  if (step === undefined) {
    state.announcer.announce(fillWords(state.findText('access.notMoved'), { block: name }));
    return;
  }
  state.source.apply(step);
  const movedBlock = step.focus[0] ?? (move.moving.kind === 'blocks' ? move.moving.top : undefined);
  if (movedBlock !== undefined) state.view.setState({ focus: { block: movedBlock } });
  state.announcer.announce(fillWords(state.findText('access.moved'), { block: name }));
}

/** Leaves move mode with nothing changed (08 §13.3 "Escape"). */
export function cancelMove(state: Pick<AccessState, 'moveStore' | 'announcer' | 'findText'>): void {
  state.moveStore.setState({ move: undefined });
  state.announcer.announce(state.findText('access.moveCancelled'));
}
