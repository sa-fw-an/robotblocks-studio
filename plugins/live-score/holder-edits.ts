import { listChain, makeIdMaker } from '@rbs/plugin-api';
import type { BlockId, PluginApi, Project, ProjectBlock } from '@rbs/plugin-api';
import { startLinkStep, unwrapHolder, wrapRow } from './block-links';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';

// A new block's id only needs to be new in this project.
const ID_START = 'score';

/** Puts the note blocks from `first` to `last`, one row, in a new holder block, like a `tie`, in one edit step. */
export function addHolder(
  api: PluginApi,
  keeper: ScoreKeeper,
  row: { first: BlockId; last: BlockId },
  holder: { block: ProjectBlock; label: string },
): void {
  const project = api.program.read();
  const step = startLinkStep(project);
  const id = makeIdMaker(project, ID_START)();
  const changed = listChain(project, row.first);
  wrapRow(step, row, { id, block: holder.block });
  api.program.apply({ label: holder.label, source: 'tool', changes: step.changes, focus: [id] });
  // The notes show dashed until the next Play, like any note the score changed.
  for (const block of changed.slice(0, changed.indexOf(row.last) + 1)) markChanged(keeper, block);
}

/** Takes a holder block, like a `tie`, away, leaving its blocks where it was, in one edit step. */
export function takeHolderAway(
  api: PluginApi,
  keeper: ScoreKeeper,
  project: Project,
  holder: { id: BlockId; label: string },
): void {
  const inside = listChain(project, project.blocks[holder.id]?.inside?.do);
  const step = startLinkStep(project);
  unwrapHolder(step, holder.id);
  const focus = inside.slice(0, 1);
  api.program.apply({ label: holder.label, source: 'tool', changes: step.changes, focus });
  for (const block of inside) markChanged(keeper, block);
}
