import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, Change, EditStep, PluginApi, PlainValue, Project } from '@rbs/plugin-api';
import { stepPitchName, stepPitchText } from './pitch-step';
import { readPitch, trueSemitones } from './read-pitch';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';
import { cantEditWords, changedWords, readSlot } from './slot-edits';

/** A pitch as music's `music.pitch` slot saves it, like `{ name: 'sol', octave: 4 }`. */
type SavedPitch = { name: string; octave: number };

// A pitch typed in hertz or as a scale degree is a number: it has no name to step.
function readSavedPitch(value: PlainValue): SavedPitch | undefined {
  if (!isPlainObject(value)) return undefined;
  const { name, octave } = value;
  if (typeof name !== 'string' || typeof octave !== 'number') return undefined;
  return { name, octave };
}

function stepSavedPitch(pitch: SavedPitch, steps: number): SavedPitch | undefined {
  const stepped = stepPitchName(pitch.name, steps);
  if (stepped === undefined) return undefined;
  return { name: stepped.name, octave: pitch.octave + stepped.octaves };
}

// How many semitones a saved pitch rises when it changes, so its heads rise as many, whatever shift a transpose adds.
function semitonesBetween(before: SavedPitch, after: SavedPitch): number | undefined {
  const from = readPitch(`${before.name} ${String(before.octave)}`);
  const to = readPitch(`${after.name} ${String(after.octave)}`);
  return from === undefined || to === undefined
    ? undefined
    : trueSemitones(to) - trueSemitones(from);
}

function headsOf(keeper: ScoreKeeper, blocks: BlockId[]) {
  const notes = keeper.score.threads.flatMap((thread) => thread.notes);
  return notes.flatMap((note) => note.pitches).filter((pitch) => blocks.includes(pitch.block));
}

// A tie joins notes of one pitch, so a tied head changes the block of every note the tie joins, before and after it,
// or the tie breaks.
function blocksOfHead(keeper: ScoreKeeper, pitchBlock: BlockId): BlockId[] {
  const notes = keeper.score.threads.flatMap((thread) => thread.notes);
  const tied = notes
    .flatMap((note) => note.pitches)
    .filter((pitch) => pitch.block === pitchBlock || pitch.tiedBlocks.includes(pitchBlock))
    .flatMap((pitch) => [pitch.block, ...pitch.tiedBlocks]);
  return [...new Set([pitchBlock, ...tied])];
}

function writesPitch(project: Project, block: BlockId, pitch: SavedPitch): boolean {
  const reading = readSlot(project, block, 'music.pitch', 'pitch');
  const saved = reading.kind === 'plain' ? readSavedPitch(reading.value) : undefined;
  return saved?.name === pitch.name && saved.octave === pitch.octave;
}

// Every head these blocks gave moves at once; the score draws what played, so it steps what played (11 §6.4).
function moveHeads(keeper: ScoreKeeper, blocks: BlockId[], steps: number, semitones: number) {
  let movedText = '';
  for (const pitch of headsOf(keeper, blocks)) {
    pitch.text = stepPitchText(pitch.text, steps, semitones);
    // Its old hertz no longer holds, so the piano roll places it by its new name.
    pitch.hz = undefined;
    movedText = pitch.text;
  }
  for (const block of blocks) markChanged(keeper, block);
  return movedText;
}

function pitchStep(
  blocks: BlockId[],
  before: PlainValue,
  after: SavedPitch,
  focus: BlockId,
): EditStep {
  const changes: Change[] = blocks.map((id) => ({
    kind: 'setSlot',
    id,
    slot: 'pitch',
    before,
    after,
  }));
  return { label: 'live-score.steps.pitch', source: 'tool', changes, focus: [focus] };
}

/** Moves a pitch block's pitch up (more than 0) or down by written steps in one edit step, with the blocks a tie joined
 * to it, and its heads on the score. Gives the words to show. */
export function editPitch(
  api: PluginApi,
  keeper: ScoreKeeper,
  pitchBlock: BlockId,
  steps: number,
): string {
  const project = api.program.read();
  const reading = readSlot(project, pitchBlock, 'music.pitch', 'pitch');
  if (reading.kind !== 'plain') return cantEditWords(api, reading);
  const pitch = readSavedPitch(reading.value);
  if (pitch === undefined) return cantEditWords(api, { kind: 'other' });
  const blocks = blocksOfHead(keeper, pitchBlock);
  // Tied notes must stay one pitch, so they change together only when every block writes it the same way.
  if (!blocks.every((block) => writesPitch(project, block, pitch))) {
    return api.text.find('edit.tiedWrittenDifferently');
  }
  // Inside an invert a written step up sounds down, so the score can't move what played the way it was asked.
  if (headsOf(keeper, blocks).some((head) => head.shift === null)) {
    return api.text.find('edit.unevenShift');
  }
  const after = stepSavedPitch(pitch, steps);
  const semitones = after === undefined ? undefined : semitonesBetween(pitch, after);
  if (after === undefined || semitones === undefined) return cantEditWords(api, { kind: 'other' });
  api.program.apply(pitchStep(blocks, reading.value, after, pitchBlock));
  return changedWords(api, moveHeads(keeper, blocks, steps, semitones));
}
