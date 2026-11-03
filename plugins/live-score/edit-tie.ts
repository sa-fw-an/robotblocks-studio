import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import { holderOf, rowOf, startLinkStep, unwrapHolder, wrapRow } from './block-links';
import type { LiveNote } from './live-score';
import { newBlockId } from './new-block-id';
import { findPlayedNote } from './played-note';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';

const TIE_BLOCK = 'music.tie';

// The same pitch by its hertz when music sent them, else by its name.
function isSamePitch(first: LiveNote['pitches'][number], second: LiveNote['pitches'][number]) {
  if (first.hz !== undefined && second.hz !== undefined) return first.hz === second.hz;
  return first.text === second.text;
}

// A tie only joins a pitch both notes play: in a chord, only those pitches are held (11 §5.5).
function sharesPitch(first: LiveNote, second: LiveNote): boolean {
  return first.pitches.some((pitch) => second.pitches.some((other) => isSamePitch(pitch, other)));
}

// The notes inside show dashed until the next Play, like any note the score changed.
function untie(api: PluginApi, keeper: ScoreKeeper, project: Project, tie: BlockId): string {
  const inside = rowOf(project, project.blocks[tie]?.inside?.do);
  const step = startLinkStep(project);
  unwrapHolder(step, tie);
  const label = 'live-score.steps.untie';
  api.program.apply({ label, source: 'tool', changes: step.changes, focus: inside.slice(0, 1) });
  for (const block of inside) markChanged(keeper, block);
  return api.text.find('edit.untied');
}

// Why two notes can't be tied from the score, as the words to show; undefined when they can.
function whyNotTie(project: Project, note: LiveNote, next: LiveNote | undefined) {
  if (next === undefined) return 'edit.noNextNote';
  if (project.blocks[note.block]?.next !== next.block) return 'edit.tieNotNext';
  return sharesPitch(note, next) ? undefined : 'edit.tieSamePitch';
}

/** Ties a note to the next one its thread played, by putting both note blocks in a `tie`, or takes away the `tie` its note block is in, in one edit step. Gives the words to show. */
export function toggleTie(api: PluginApi, keeper: ScoreKeeper, noteBlock: BlockId, at: number) {
  const project = api.program.read();
  const holder = holderOf(project, noteBlock);
  if (holder !== undefined && project.blocks[holder]?.name === TIE_BLOCK) {
    return untie(api, keeper, project, holder);
  }
  const played = findPlayedNote(keeper.score, noteBlock, at);
  if (played === undefined) return api.text.find('edit.onlyInBlocks');
  const [next] = played.after;
  const why = whyNotTie(project, played.note, next);
  if (why !== undefined || next === undefined) return api.text.find(why ?? 'edit.noNextNote');
  const step = startLinkStep(project);
  const tie = { id: newBlockId(project, []), block: { name: TIE_BLOCK } };
  wrapRow(step, { first: noteBlock, last: next.block }, tie);
  const label = 'live-score.steps.tie';
  api.program.apply({ label, source: 'tool', changes: step.changes, focus: [tie.id] });
  markChanged(keeper, noteBlock);
  markChanged(keeper, next.block);
  return api.text.find('edit.tied');
}
