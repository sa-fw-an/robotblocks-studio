import { mouthsOf } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, Project } from '@rbs/plugin-api';
import type { FindBlock } from './block-form';

/** Whether a block can be collapsed: a block with a mouth that holds blocks, whose plugin is on (08 §7, §10). */
export function canCollapse(project: Project, findBlock: FindBlock, id: BlockId): boolean {
  const block = project.blocks[id];
  const definition = block === undefined ? undefined : findBlock(block.name);
  // An empty mouth would fold to a badge saying "…0", hiding nothing.
  const hasBlocksInside = Object.keys(block?.inside ?? {}).length > 0;
  return definition !== undefined && mouthsOf(definition).length > 0 && hasBlocksInside;
}

function isCollapsed(project: Project, id: BlockId): boolean {
  return project.blocks[id]?.collapsed === true;
}

function foldStep(changes: Change[], isCollapsing: boolean, focus: BlockId[]): EditStep {
  return {
    label: isCollapsing ? 'editor.steps.collapse' : 'editor.steps.expand',
    source: 'user',
    changes,
    focus,
  };
}

/** Collapses or expands one block, as one edit step (05 §4.2). */
export function makeFoldStep(project: Project, id: BlockId, isCollapsing: boolean): EditStep {
  const wasCollapsed = isCollapsed(project, id);
  const change: Change = { kind: 'setCollapsed', id, before: wasCollapsed, after: isCollapsing };
  return foldStep([change], isCollapsing, [id]);
}

/** Collapses the top block of every stack that can collapse, as one edit step (08 §7). */
export function makeCollapseAllStep(project: Project, findBlock: FindBlock): EditStep {
  const changes: Change[] = project.stacks
    .map((stack) => stack.top)
    .filter((top) => !isCollapsed(project, top) && canCollapse(project, findBlock, top))
    .map((top) => ({ kind: 'setCollapsed', id: top, before: false, after: true }));
  return foldStep(changes, true, []);
}

/** Expands these collapsed blocks, as one edit step. "Show me" uses it to open every block hiding a problem (08 §12). */
export function makeExpandStep(ids: readonly BlockId[], focus: BlockId[]): EditStep {
  const changes: Change[] = ids.map((id) => ({
    kind: 'setCollapsed',
    id,
    before: true,
    after: false,
  }));
  return foldStep(changes, false, focus);
}

/** Expands every collapsed block, so nothing stays hidden, as one edit step (08 §7). */
export function makeExpandAllStep(project: Project): EditStep {
  return makeExpandStep(
    Object.keys(project.blocks).filter((id) => isCollapsed(project, id)),
    [],
  );
}
