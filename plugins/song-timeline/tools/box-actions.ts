import { nameKey } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import type { LogicActionsService } from '../../logic/services';
import { whyNotPart } from '../part-safety';
import { findBox, lastGap } from '../read-rows';
import type { Box, Row } from '../read-rows';
import {
  addPart,
  copyBox,
  makePart,
  moveBox,
  removeBox,
  repeatBox,
  settingsAbove,
  startSong,
} from '../row-edits';
import type { RowEdit } from '../row-edits';
import { findAction, readDefinitions } from '../song-blocks';
import { nameOfBox, wordsOf } from './box-words';
import type { Timeline } from './use-timeline';

type BoxEdit = (project: Project, row: Row, box: Box) => RowEdit | undefined;

function tellDone(timeline: Timeline, key: string, box: Box, more: Record<string, string> = {}) {
  const { api, tell } = timeline;
  tell({ words: wordsOf(api, `done.${key}`, { name: nameOfBox(api, box), ...more }) });
}

function tellSongChanged({ api, tell }: Timeline): void {
  tell({ words: api.text.find('songChanged') });
}

function editBox(timeline: Timeline, id: BlockId, makeEdit: BoxEdit): void {
  timeline.edit((project, rows) => {
    const found = findBox(rows, id);
    if (found !== undefined) return makeEdit(project, found.row, found.box);
    tellSongChanged(timeline);
    return undefined;
  });
}

function tellMoved(timeline: Timeline, row: Row, box: Box, next: Box | undefined): void {
  const key = next === undefined ? 'movedToEnd' : 'movedBefore';
  const isPastSetting = settingsAbove(row, box) !== settingsAbove(row, next);
  const more: Record<string, string> =
    next === undefined ? {} : { next: nameOfBox(timeline.api, next) };
  tellDone(timeline, isPastSetting ? `${key}PastSetting` : key, box, more);
}

/** Moves a box in front of the box with the block `before`, or to the row's end without one. */
export function moveInFront(timeline: Timeline, id: BlockId, before: BlockId | undefined): void {
  editBox(timeline, id, (project, row, box) => {
    const next = findBox([row], before);
    if (before !== undefined && next === undefined) {
      tellSongChanged(timeline);
      return undefined;
    }
    const edit = moveBox(project, row, box, next?.index ?? lastGap(row));
    if (box.isLast) tellDone(timeline, 'staysLast', box);
    if (edit !== undefined) tellMoved(timeline, row, box, next?.box);
    return edit;
  });
}

/** Moves a box one place back or on, or says why it stays. */
export function moveByOne(timeline: Timeline, id: BlockId, step: 1 | -1): void {
  const found = findBox(timeline.rows, id);
  if (found === undefined) return;
  const { row, box, index } = found;
  const neighbour = row.boxes[index + step];
  const last = [box, neighbour].find((each) => each?.isLast === true);
  if (last !== undefined) tellDone(timeline, 'staysLast', last);
  else if (neighbour === undefined) tellDone(timeline, step === 1 ? 'isLast' : 'isFirst', box);
  else moveInFront(timeline, id, row.boxes[step === 1 ? index + 2 : index - 1]?.id);
}

/** Makes a part play this many times. */
export function repeatChosen(timeline: Timeline, id: BlockId, times: number): void {
  editBox(timeline, id, (project, row, box) => {
    if (times === 1) tellDone(timeline, 'playsOnce', box);
    else tellDone(timeline, 'repeated', box, { count: String(times) });
    return repeatBox(project, row, box, times);
  });
}

/** Puts a copy of a box right after it. */
export function copyChosen(timeline: Timeline, id: BlockId): void {
  editBox(timeline, id, (project, row, box) => {
    tellDone(timeline, 'copied', box);
    return copyBox(project, row, box);
  });
}

/** Takes a box out of the song. */
export function removeChosen(timeline: Timeline, id: BlockId): void {
  editBox(timeline, id, (project, row, box) => {
    tellDone(timeline, box.parts.length === 0 ? 'removedBlocks' : 'removed', box);
    return removeBox(project, row, box);
  });
}

/** The first "part 1", "part 2" that no action is called. */
function freePartName({ api }: Timeline): string {
  const actions = api.services.get<LogicActionsService>('logic.actions');
  let number = 1;
  const nameNow = () => wordsOf(api, 'newPartName', { number: String(number) });
  while (actions.freeName(nameNow()) !== nameNow()) number += 1;
  return nameNow();
}

/** Moves a box's blocks into a new part, or says why the song wouldn't sound the same. */
export function makePartOf(timeline: Timeline, id: BlockId): void {
  const { api, tell } = timeline;
  editBox(timeline, id, (project, row, box) => {
    // The blocks playing now would leave their stack, which ends it.
    const refusal =
      api.engine.status() === 'stopped'
        ? whyNotPart(project, readDefinitions(api.blocks), box)
        : 'playing';
    if (refusal !== undefined) {
      tell({ words: api.text.find(`cannot.${refusal}`), isProblem: true });
      return undefined;
    }
    const name = freePartName(timeline);
    timeline.focusNext.current = true;
    tell({ words: wordsOf(api, 'done.madePart', { name }) });
    return makePart(project, row, box, name);
  });
}

/** Adds a part after the chosen box, or at the end of the chosen or first row. Without a name it makes a new part. */
export function addPartToSong(timeline: Timeline, chosenName?: string): void {
  const { api, tell, chosen } = timeline;
  const name = chosenName ?? freePartName(timeline);
  timeline.edit((project, rows) => {
    const found = findBox(rows, chosen);
    const row = found?.row ?? rows.find(({ start }) => start === chosen) ?? rows[0];
    if (row === undefined) return undefined;
    const gap = found === undefined ? lastGap(row) : Math.min(found.index + 1, lastGap(row));
    tell({ words: wordsOf(api, 'done.added', { name }) });
    return addPart(project, { row, gap, name, isNew: chosenName === undefined });
  });
}

/** Makes a first Start block with a first part in it. */
export function startFirstSong(timeline: Timeline): void {
  const name = freePartName(timeline);
  timeline.focusNext.current = true;
  timeline.edit((project) => startSong(project, name));
}

/** Plays the song from a box, or plays the box again and again. */
export async function playBox(
  { api, tell }: Timeline,
  { id }: Box,
  options: { isLooping?: boolean } = {},
): Promise<void> {
  tell(undefined);
  const isPlaying = await api.actions.playFrom(id, options);
  if (!isPlaying) tell({ words: api.text.find('cannot.playFrom'), isProblem: true });
}

/** The one action a box plays, when it plays only one, so it can be renamed. */
export function onlyPartOf(project: Project, { parts }: Box): string | undefined {
  const [name] = parts;
  if (name === undefined || findAction(project, name) === undefined) return undefined;
  return parts.every((part) => nameKey(part) === nameKey(name)) ? name : undefined;
}

// On a phone the tool lies over the whole page, the blocks too.
function isOverBlocks(): boolean {
  return document.querySelector('[aria-modal="true"] .song-timeline') !== null;
}

/** Shows the blocks of a part in the editor, or the box's own blocks. */
export function showBlocksOf({ api, project, toolWindow }: Timeline, box: Box): void {
  const name = onlyPartOf(project, box);
  api.tools.showBlock((name === undefined ? undefined : findAction(project, name)) ?? box.id);
  if (isOverBlocks()) toolWindow.close();
}
