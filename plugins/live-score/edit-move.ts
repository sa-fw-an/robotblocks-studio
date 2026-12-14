import type { BlockId, PluginApi } from '@rbs/plugin-api';
import { moveWords } from './move-words';
import type { TurtleMoved } from './read-messages';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';
import { cantEditWords, changedWords, readSlot, slotsStep } from './slot-edits';

/** A number of a move: the turtle block's slot that holds it, and the field of `turtle.moved` that carries it. */
type MoveNumber = { slot: string; field: 'amount' | 'angle' | 'radius' | 'heading' | 'x' | 'y' };

/** The turtle block each kind of move comes from, and its numbers, as the turtle plugin names them. */
const MOVE_BLOCKS: Record<TurtleMoved['kind'], { block: string; numbers: MoveNumber[] }> = {
  forward: { block: 'turtle.forward', numbers: [{ slot: 'steps', field: 'amount' }] },
  back: { block: 'turtle.back', numbers: [{ slot: 'steps', field: 'amount' }] },
  left: { block: 'turtle.left', numbers: [{ slot: 'degrees', field: 'amount' }] },
  right: { block: 'turtle.right', numbers: [{ slot: 'degrees', field: 'amount' }] },
  arc: {
    block: 'turtle.arc',
    numbers: [
      { slot: 'angle', field: 'angle' },
      { slot: 'radius', field: 'radius' },
    ],
  },
  setHeading: { block: 'turtle.set-heading', numbers: [{ slot: 'degrees', field: 'heading' }] },
  setXY: {
    block: 'turtle.set-xy',
    numbers: [
      { slot: 'x', field: 'x' },
      { slot: 'y', field: 'y' },
    ],
  },
  bezier: {
    block: 'turtle.bezier',
    numbers: [
      { slot: 'x', field: 'x' },
      { slot: 'y', field: 'y' },
    ],
  },
};

/** A move on the score: its turtle block and what kind of move it made. */
export type MoveTarget = { block: BlockId; kind: TurtleMoved['kind'] };

/** The kind of move a note's `data-move` names; undefined for a note that is no move. */
export function findMoveKind(text: string | null): TurtleMoved['kind'] | undefined {
  return Object.keys(MOVE_BLOCKS).find((kind): kind is TurtleMoved['kind'] => kind === text);
}

/** A move block's numbers by slot name, like `{ steps: 100 }`, or the words that say why they can't change here. */
export type MoveNumbers = { numbers: Record<string, number> } | { cantEdit: string };

/** Reads the numbers typed into a move's block, to show in the number box; only numbers typed in can change. */
export function readMoveNumbers(api: PluginApi, { block, kind }: MoveTarget): MoveNumbers {
  const project = api.program.read();
  const numbers: Record<string, number> = {};
  for (const { slot } of MOVE_BLOCKS[kind].numbers) {
    const reading = readSlot(project, block, MOVE_BLOCKS[kind].block, slot);
    if (reading.kind !== 'plain' || typeof reading.value !== 'number') {
      return { cantEdit: cantEditWords(api, reading) };
    }
    numbers[slot] = reading.value;
  }
  return { numbers };
}

// Every move of this block shows its new numbers at once.
function changeMoves(keeper: ScoreKeeper, block: BlockId, typed: Record<string, number>) {
  const moves = keeper.score.threads.flatMap((thread) => thread.moves);
  const changed = moves.filter((move) => move.block === block);
  for (const move of changed) {
    for (const { slot, field } of MOVE_BLOCKS[move.kind].numbers) move[field] = typed[slot];
  }
  markChanged(keeper, block);
  return changed[0];
}

/** Writes the numbers typed in the number box into a move's block, in one edit step. Gives the words to show; undefined when nothing changed. */
export function editMove(
  api: PluginApi,
  keeper: ScoreKeeper,
  target: MoveTarget,
  typed: Record<string, number>,
): string | undefined {
  const read = readMoveNumbers(api, target);
  if ('cantEdit' in read) return read.cantEdit;
  const after = Object.fromEntries(
    Object.entries(typed).filter(([slot, number]) => read.numbers[slot] !== number),
  );
  if (Object.keys(after).length === 0) return undefined;
  api.program.apply(slotsStep(target.block, read.numbers, after, 'live-score.steps.move'));
  const move = changeMoves(keeper, target.block, { ...read.numbers, ...after });
  if (move === undefined) return undefined;
  return changedWords(
    api,
    moveWords(move, (key) => api.text.find(key)),
  );
}
