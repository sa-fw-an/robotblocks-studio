import {
  compareFractions,
  fractionToText,
  newStacksStep,
  subtractFractions,
} from '@rbs/plugin-api';
import type { BlockId, EditStep, Fraction, NewBlock, Project } from '@rbs/plugin-api';
import { cellStarts, isDrumRuler, soundName } from './rulers';
import type { Ruler, RulerCell } from './rulers';

// Ids only need to be new inside this project. Numbered ids keep the golden files the same each time.
const ID_START = 'rm';

/** The words a save needs: the rhythm action's name, and the drum action's name with `{drum}` in it. */
export type SaveWords = { rhythm: string; drumAction: string };

/** Pieces in a row with the same length and the same rest: they are written as one block. */
type Run = { count: number; value: Fraction; isRest: boolean };

// An action with this name, or the name and the first free number, holding the blocks.
function actionBlock(name: string, inside: NewBlock[]): NewBlock {
  return { name: 'logic.action', slots: { name }, uniqueSlot: 'name', inside: { do: inside } };
}

// One edit step adding each action as its own stack, side by side, beside the tool block.
function actionsStep(
  project: Project,
  actions: NewBlock[],
  label: string,
  toolBlock: BlockId | undefined,
): EditStep {
  const stacks = actions.map((action) => [action]);
  return newStacksStep(project, { label, idStart: ID_START, stacks, beside: toolBlock });
}

function isSameRun(run: Run, cell: RulerCell): boolean {
  const { value } = cell;
  return (
    run.isRest === cell.isRest && run.value.top === value.top && run.value.bottom === value.bottom
  );
}

/** Groups pieces in a row that have the same length and the same rest, to count them into one block. */
export function runsOf(cells: readonly RulerCell[]): Run[] {
  const runs: Run[] = [];
  for (const cell of cells) {
    const last = runs.at(-1);
    if (last !== undefined && isSameRun(last, cell)) last.count += 1;
    else runs.push({ count: 1, value: cell.value, isRest: cell.isRest });
  }
  return runs;
}

/** Every place any ruler splits, merged into one list of lengths. Rests are not kept. */
export function mergedValues(rulers: readonly Ruler[]): Fraction[] {
  const places = new Map<string, Fraction>();
  for (const ruler of rulers) {
    for (const start of cellStarts(ruler)) places.set(fractionToText(start), start);
  }
  const sorted = [...places.values()].toSorted(compareFractions);
  return sorted.slice(1).map((place, index) => subtractFractions(place, sorted[index] ?? place));
}

/** The one edit step "Save rhythms" applies: an action of rhythm blocks, merged from every ruler. */
export function makeRhythmsStep(
  project: Project,
  rulers: readonly Ruler[],
  words: SaveWords,
  toolBlock: BlockId | undefined,
): EditStep {
  const runs = runsOf(mergedValues(rulers).map((value) => ({ value, isRest: false })));
  const rhythms = runs.map((run) => ({
    name: 'music.rhythm',
    slots: { count: run.count, value: fractionToText(run.value) },
  }));
  const action = actionBlock(words.rhythm, rhythms);
  return actionsStep(project, [action], 'rhythm-maker.steps.saveRhythms', toolBlock);
}

// An instrument ruler's notes play middle C, a pitch letters spell the same in every key.
const MIDDLE_C = { name: 'C', octave: 4 };

// What a sounding piece holds: a drum hit, or a pitch the instrument around it plays.
function soundBlock(ruler: Ruler): NewBlock {
  if (isDrumRuler(ruler)) return { name: 'drums.play-drum', slots: { drum: soundName(ruler) } };
  return { name: 'music.pitch', slots: { pitch: MIDDLE_C } };
}

// A note holding the sound, or a rest; several in a row go in a repeat.
function runBlock(ruler: Ruler, run: Run): NewBlock {
  const sound = run.isRest ? { name: 'music.rest' } : soundBlock(ruler);
  const value = fractionToText(run.value);
  const note = { name: 'music.note', slots: { value }, inside: { do: [sound] } };
  if (run.count === 1) return note;
  return { name: 'logic.repeat', slots: { times: run.count }, inside: { do: [note] } };
}

// An instrument ruler's notes go inside a set-instrument, so they play on that instrument.
function rulerBlocks(ruler: Ruler): NewBlock[] {
  const notes = runsOf(ruler.cells).map((run) => runBlock(ruler, run));
  if (isDrumRuler(ruler)) return notes;
  const slots = { instrument: ruler.sound };
  return [{ name: 'music.set-instrument', slots, inside: { do: notes } }];
}

/** The one edit step "Save drum machine" applies: an action for each ruler, playing its sound in its rhythm. */
export function makeDrumMachineStep(
  project: Project,
  rulers: readonly Ruler[],
  words: SaveWords,
  toolBlock: BlockId | undefined,
): EditStep {
  const actions = rulers.map((ruler) => {
    const name = words.drumAction.replace('{drum}', soundName(ruler));
    return actionBlock(name, rulerBlocks(ruler));
  });
  return actionsStep(project, actions, 'rhythm-maker.steps.saveDrumMachine', toolBlock);
}
