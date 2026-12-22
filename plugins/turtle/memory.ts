import type { PluginMemory } from '@rbs/plugin-api';
import type { StageDrawing, StagePoint } from '../stage/services';
import type { LineLook } from './hollow-outline';
import type { TravelPiece } from './travel';

/** One turtle: where it is, which way it faces, and its pen. */
export type Turtle = {
  // The top block id of the stack this turtle belongs to.
  stack: string;
  // 0 for the first turtle made since Play, then 1, 2… It picks the pen colour and the shell colour.
  number: number;
  // Which of the shell colours its picture shows. It starts from its number; ensemble can change it.
  shell: number;
  x: number;
  y: number;
  // Degrees, clockwise from up.
  heading: number;
  isPenDown: boolean;
  hue: number;
  shade: number;
  grey: number;
  translucency: number;
  penSize: number;
  font: string;
  controlPoint1: StagePoint;
  controlPoint2: StagePoint;
};

/** One move or turn made inside a note, or between the notes of a tie or tuplet, kept until the note's times are known: its turtle's stack, the stretches it
 * went along in order, how its lines look, where it ends and faces then, and the degrees it turned on the way. */
export type NoteStep = {
  stack: string;
  pieces: TravelPiece[];
  look: LineLook;
  end: StagePoint;
  heading: number;
  turned: number;
  // Fills and words made after this step in the note, drawn once its lines are whole.
  drawingsAfter: StageDrawing[];
  // Made between two notes of a tie or tuplet, so it takes no time and is drawn as the next note starts.
  isInstant: boolean;
  // The number music gives the note it belongs to, once that note's blocks have run.
  note: number | null;
};

// What the `fill`, `hollow-line` and `wrap` mouths switch on. It lives with the thread, so a thread
// that is stopped halfway through a mouth never leaves its turtle stuck in that mode.
type TurtleThreadMemory = {
  // The stack whose turtle this thread drives: its home stack.
  turtle: string;
  // The corners of the shape being filled, one list for each part drawn without lifting the pen, or null when no `fill` is running.
  fillParts: StagePoint[][] | null;
  isHollow: boolean;
  // null when no `wrap` block is around the blocks running: the project's wrap setting decides then.
  isWrapping: boolean | null;
  // The moves and turns made for notes music has yet to time, drawn once it does.
  noteSteps: NoteStep[];
};

type TurtleSharedMemory = {
  // One turtle per stack, by the stack's top block id. Play makes this fresh, so every turtle goes back to its start place.
  turtles: Record<string, Turtle>;
  // For each stack, the run times its floating ♪ marks end, so a turtle shows only a few at once.
  noteMarkEnds: Record<string, number[]>;
  // How many ♪ marks this run has made, so each gets its own sprite id.
  noteMarksMade: number;
};

const memory: PluginMemory<TurtleThreadMemory, TurtleSharedMemory> = {
  thread: (thread) => ({
    turtle: thread.home,
    fillParts: null,
    isHollow: false,
    isWrapping: null,
    noteSteps: [],
  }),
  shared: { turtles: {}, noteMarkEnds: {}, noteMarksMade: 0 },
  // Named after the `x`, `y` and `heading` blocks, so a Status tool holding them shows these; the Oscilloscope reads `penColor`.
  // A turtle not made yet is at home: the centre, facing up.
  statusFields: (thread, shared) => {
    const turtle = shared.turtles[thread.turtle];
    const place = { x: turtle?.x ?? 0, y: turtle?.y ?? 0, heading: turtle?.heading ?? 0 };
    if (turtle === undefined) return place;
    return { ...place, penColor: { hue: turtle.hue, shade: turtle.shade, grey: turtle.grey } };
  },
};

export default memory;
