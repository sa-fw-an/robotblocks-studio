import { makeIdMaker } from '@rbs/plugin-api';
import type { BlockId, Change, PluginApi, Project } from '@rbs/plugin-api';
import { countPlays } from './live-score';
import type { LiveThread } from './live-score';
import { keyName } from './piano-roll-plan';
import { spellKey } from './read-pitch';
import type { ScoreKeeper } from './score-keeper';

/** Where a click in a thread's piano roll adds a note: the key of its row, as semitones above C0, and its run time in seconds. */
export type RollSpot = { thread: number; key: number; time: number };

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// A new note is a quarter note, saved as a note value slot saves it.
const NEW_NOTE_VALUE = '1/4';
// A new block's id only needs to be new in this project.
const ID_START = 'score';

// The key is written as music saves a pitch: a letter, a sharp for a black key, and its octave.
function savedPitch(key: number) {
  const { letter, alter, octave } = spellKey(key);
  return { name: `${LETTERS[letter] ?? 'C'}${alter > 0 ? '#' : ''}`, octave };
}

function lastBlockOfStack(project: Project, top: BlockId): BlockId | undefined {
  let block = project.blocks[top] === undefined ? undefined : top;
  while (block !== undefined && project.blocks[block]?.next !== undefined) {
    block = project.blocks[block]?.next;
  }
  return block;
}

// The new note goes after the note block that played just before the spot, or at the end of the stack.
function findParent(project: Project, thread: LiveThread, time: number) {
  const before = thread.notes.filter((note) => note.start <= time).at(-1);
  if (before === undefined) return { parent: lastBlockOfStack(project, thread.stack) };
  return { parent: project.blocks[before.block] === undefined ? undefined : before.block, before };
}

function addChanges(project: Project, parent: BlockId, key: number) {
  const makeId = makeIdMaker(project, ID_START);
  const pitchId = makeId();
  const noteId = makeId();
  const oldNext = project.blocks[parent]?.next;
  const note = {
    name: 'music.note',
    slots: { value: NEW_NOTE_VALUE },
    inside: { do: pitchId },
    ...(oldNext === undefined ? {} : { next: oldNext }),
  };
  const pitch = { name: 'music.pitch', slots: { pitch: savedPitch(key) } };
  const changes: Change[] = [
    { kind: 'addBlock', id: pitchId, block: pitch },
    { kind: 'addBlock', id: noteId, block: note },
    { kind: 'setLink', parent, place: { kind: 'next' }, before: oldNext, after: noteId },
  ];
  return { noteId, changes };
}

/** Adds a quarter note that sounds at the row's pitch after the note block that played just before the spot, in one edit step. Gives the words to show. */
export function addNote(api: PluginApi, keeper: ScoreKeeper, spot: RollSpot): string {
  const project = api.program.read();
  const thread = keeper.score.threads.find((candidate) => candidate.id === spot.thread);
  const found = thread === undefined ? undefined : findParent(project, thread, spot.time);
  if (found?.parent === undefined) return api.text.find('edit.onlyInBlocks');
  // A block inside a repeat or a loop plays in many places, so "just after it" means nothing.
  if (found.before !== undefined && countPlays(keeper.score, found.before.block) !== 1) {
    return api.text.find('edit.notOnce');
  }
  // The new note sits where the note before it does, so the same transpose moves it: write it that much lower.
  const shift = found.before === undefined ? 0 : found.before.shift;
  if (shift === null) return api.text.find('edit.unevenShift');
  const { noteId, changes } = addChanges(project, found.parent, spot.key - shift);
  api.program.apply({ label: 'live-score.steps.add', source: 'tool', changes, focus: [noteId] });
  return api.text.find('edit.added').replace('{value}', keyName(spot.key));
}
