import { listChain } from '@rbs/plugin-api';
import type { BlockId, Fraction, PluginApi, Project } from '@rbs/plugin-api';
import { holderOf } from './block-links';
import { readSavedValue, savedValue } from './edit-length';
import { addHolder, takeHolderAway } from './holder-edits';
import type { LiveNote } from './live-score';
import { findPlayedNote } from './played-note';
import type { ScoreKeeper } from './score-keeper';
import { cantEditWords, readSlot } from './slot-edits';
import { isTupletValue, tupletValueFor } from './tuplet-value';

const TUPLET_BLOCK = 'music.tuplet';

// Each note's typed value, or the words that say why the notes can't make a tuplet from the score.
function readValues(api: PluginApi, project: Project, notes: readonly LiveNote[]) {
  const values: Fraction[] = [];
  for (const note of notes) {
    if (isTupletValue(note.noteValue)) return api.text.find('edit.inTuplet');
    const reading = readSlot(project, note.block, 'music.note', 'value');
    if (reading.kind !== 'plain') return cantEditWords(api, reading);
    const value = readSavedValue(reading.value);
    if (value === undefined || value.top <= 0) return cantEditWords(api, { kind: 'other' });
    values.push(value);
  }
  return values;
}

// The notes must be note blocks one right after another, so one tuplet block can hold them.
function isOneRow(project: Project, notes: readonly LiveNote[]): boolean {
  const blocks = notes.map((note) => note.block);
  return listChain(project, blocks[0]).slice(0, blocks.length).join() === blocks.join();
}

// The tuplet block's value, or the words that say why these notes make none.
function tupletOf(api: PluginApi, project: Project, notes: readonly LiveNote[], count: number) {
  const words = (key: string) => api.text.find(key).replace('{count}', String(count));
  if (notes.length < count) return words('edit.tupletTooFew');
  if (!isOneRow(project, notes)) return words('edit.tupletNotInRow');
  const values = readValues(api, project, notes);
  if (typeof values === 'string') return values;
  return tupletValueFor(values) ?? words('edit.notTuplet');
}

/** Makes this note and the next notes of its thread, `count` in all, a tuplet by putting their note blocks in a `tuplet` of the right value, or takes away the `tuplet` its note block is in, in one edit step. Gives the words to show. */
export function toggleTuplet(
  api: PluginApi,
  keeper: ScoreKeeper,
  played: { noteBlock: BlockId; at: number },
  count: number,
): string {
  const project = api.program.read();
  const holder = holderOf(project, played.noteBlock);
  if (holder !== undefined && project.blocks[holder]?.name === TUPLET_BLOCK) {
    takeHolderAway(api, keeper, project, { id: holder, label: 'live-score.steps.untuplet' });
    return api.text.find('edit.tupletRemoved');
  }
  const found = findPlayedNote(keeper.score, played.noteBlock, played.at);
  if (found === undefined) return api.text.find('edit.onlyInBlocks');
  const notes = [found.note, ...found.after].slice(0, count);
  const value = tupletOf(api, project, notes, count);
  if (typeof value === 'string') return value;
  const first = played.noteBlock;
  const last = notes.at(-1)?.block ?? first;
  const block = { name: TUPLET_BLOCK, slots: { value: savedValue(value) } };
  addHolder(api, keeper, { first, last }, { block, label: 'live-score.steps.tuplet' });
  return api.text.find('edit.tupletMade').replace('{count}', String(count));
}
