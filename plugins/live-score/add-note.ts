import { listChain, makeIdMaker } from '@rbs/plugin-api';
import type { BlockId, Change, ParentLink, PluginApi, Project } from '@rbs/plugin-api';
import { countPlays } from './live-score';
import type { LiveNote, LiveThread } from './live-score';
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

// The end of a stack: under its last block, or in its Start block's empty mouth. Nothing goes under an End block, like `forever`.
function endOfStack(api: PluginApi, project: Project, top: BlockId): ParentLink | undefined {
  const shapeOf = (id: BlockId) =>
    api.blocks.list().find(({ name }) => name === project.blocks[id]?.name)?.definition.shape;
  if (project.blocks[top] === undefined) return undefined;
  const first = shapeOf(top) === 'start' ? project.blocks[top].inside?.do : top;
  const last = listChain(project, first).at(-1);
  if (last === undefined) return { parent: top, place: { kind: 'mouth', mouth: 'do' } };
  return shapeOf(last) === 'end' ? undefined : { parent: last, place: { kind: 'next' } };
}

// The new note goes after the note block that played just before the spot, or at the end of the stack.
function findPlace(
  api: PluginApi,
  project: Project,
  thread: LiveThread,
  before: LiveNote | undefined,
): ParentLink | undefined {
  if (before === undefined) return endOfStack(api, project, thread.stack);
  if (project.blocks[before.block] === undefined) return undefined;
  return { parent: before.block, place: { kind: 'next' } };
}

function addChanges(project: Project, { parent, place }: ParentLink, key: number) {
  const makeId = makeIdMaker(project, ID_START);
  const pitchId = makeId();
  const noteId = makeId();
  // A mouth takes the note only when it is empty.
  const oldNext = place.kind === 'next' ? project.blocks[parent]?.next : undefined;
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
    { kind: 'setLink', parent, place, before: oldNext, after: noteId },
  ];
  return { noteId, changes };
}

/** Adds a quarter note that sounds at the row's pitch after the note block that played just before the spot, in one edit step. Gives the words to show. */
export function addNote(api: PluginApi, keeper: ScoreKeeper, spot: RollSpot): string {
  const project = api.program.read();
  const thread = keeper.score.threads.find((candidate) => candidate.id === spot.thread);
  const before = thread?.notes.findLast((note) => note.start <= spot.time);
  const place = thread === undefined ? undefined : findPlace(api, project, thread, before);
  if (place === undefined) return api.text.find('edit.onlyInBlocks');
  // A block inside a repeat or a loop plays in many places, so "just after it" means nothing.
  if (before !== undefined && countPlays(keeper.score, before.block) !== 1) {
    return api.text.find('edit.notOnce');
  }
  // The new note sits where the note before it does, so the same transpose moves it: write it that much lower.
  const shift = before === undefined ? 0 : before.shift;
  if (shift === null) return api.text.find('edit.unevenShift');
  const { noteId, changes } = addChanges(project, place, spot.key - shift);
  api.program.apply({ label: 'live-score.steps.add', source: 'tool', changes, focus: [noteId] });
  return api.text.find('edit.added').replace('{value}', keyName(spot.key));
}
