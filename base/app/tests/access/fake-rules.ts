import type { BlockId, Change, EditStep, LinkPlace, Project } from '@rbs/plugin-api';
import type { Spot } from '../../src/index';
import type { EditRules, Moving } from '../../src/access/edit-rules';

// A tiny stand-in for the editor's connection rules: blocks go after a command, or into a new stack.
const NEW_STACK: Spot = { kind: 'newStack', x: 0, y: 500 };

type Parent = { parent: BlockId; place: LinkPlace } | { stackIndex: number };

function findParent(project: Project, id: BlockId): Parent {
  for (const [parent, block] of Object.entries(project.blocks)) {
    if (block.next === id) return { parent, place: { kind: 'next' } };
    const mouth = Object.entries(block.inside ?? {}).find(([, child]) => child === id)?.[0];
    if (mouth !== undefined) return { parent, place: { kind: 'mouth', mouth } };
  }
  return { stackIndex: project.stacks.findIndex((stack) => stack.top === id) };
}

function unlink(project: Project, id: BlockId, replacement: BlockId | undefined): Change[] {
  const found = findParent(project, id);
  if ('parent' in found) return [{ kind: 'setLink', ...found, before: id, after: replacement }];
  const stack = project.stacks[found.stackIndex];
  if (stack === undefined) throw new Error(`${id} has no parent`);
  const removed: Change = { kind: 'removeStack', index: found.stackIndex, stack };
  if (replacement === undefined) return [removed];
  const added: Change = {
    kind: 'addStack',
    index: found.stackIndex,
    stack: { ...stack, top: replacement },
  };
  return [removed, added];
}

function attach(project: Project, id: BlockId, spot: Spot): Change[] {
  if (spot.kind === 'newStack') {
    const stack = { top: id, x: spot.x, y: spot.y };
    return [{ kind: 'addStack', index: project.stacks.length, stack }];
  }
  if (spot.kind !== 'next') throw new Error('The fake rules only drop after a block');
  const after = project.blocks[spot.block]?.next;
  return [
    { kind: 'setLink', parent: id, place: { kind: 'next' }, before: undefined, after },
    { kind: 'setLink', parent: spot.block, place: { kind: 'next' }, before: after, after: id },
  ];
}

function movingId(moving: Moving): BlockId {
  return moving.kind === 'blocks' ? moving.top : 'new1';
}

/** The step the Delete key's editor action applies: the block goes, the blocks below move up. */
export function makeFakeDeleteStep(project: Project, block: BlockId): EditStep {
  const found = project.blocks[block];
  if (found === undefined) throw new Error(`${block} doesn't exist`);
  const changes: Change[] = [...unlink(project, block, found.next)];
  if (found.next !== undefined) {
    changes.push({ kind: 'setLink', parent: block, place: { kind: 'next' }, before: found.next });
  }
  const removed = structuredClone(found);
  delete removed.next;
  changes.push({ kind: 'removeBlock', id: block, block: removed });
  return { label: 'editor.steps.delete', source: 'user', changes, focus: [] };
}

/** Edit rules for single blocks with nothing below them, enough to test the keyboard. */
export function makeFakeRules(): EditRules & { madeSteps: EditStep[] } {
  const madeSteps: EditStep[] = [];
  return {
    madeSteps,
    findSpots(project, moving) {
      const commands = Object.keys(project.blocks).filter(
        (id) => id !== movingId(moving) && project.blocks[id]?.name === 'sea.swim',
      );
      return [...commands.map((block): Spot => ({ kind: 'next', block })), NEW_STACK];
    },
    makeMoveStep(project, moving, spot) {
      const id = movingId(moving);
      const adding: Change[] =
        moving.kind === 'new'
          ? [{ kind: 'addBlock', id, block: { name: moving.fullName, slots: { far: 4 } } }]
          : unlink(project, id, undefined);
      const step: EditStep = {
        label: 'Move swim',
        source: 'user',
        changes: [...adding, ...attach(project, id, spot)],
        focus: [id],
      };
      madeSteps.push(step);
      return step;
    },
  };
}
