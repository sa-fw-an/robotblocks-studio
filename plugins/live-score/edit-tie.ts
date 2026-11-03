import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import { holderOf } from './block-links';
import { addHolder, takeHolderAway } from './holder-edits';
import type { LiveNote } from './live-score';
import { findPlayedNote } from './played-note';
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
    takeHolderAway(api, keeper, project, { id: holder, label: 'live-score.steps.untie' });
    return api.text.find('edit.untied');
  }
  const played = findPlayedNote(keeper.score, noteBlock, at);
  if (played === undefined) return api.text.find('edit.onlyInBlocks');
  const [next] = played.after;
  const why = whyNotTie(project, played.note, next);
  if (why !== undefined || next === undefined) return api.text.find(why ?? 'edit.noNextNote');
  const tie = { block: { name: TIE_BLOCK }, label: 'live-score.steps.tie' };
  addHolder(api, keeper, { first: noteBlock, last: next.block }, tie);
  return api.text.find('edit.tied');
}
