/** A drawing row's numbers, by the slot names of its turtle block, like `{ steps: 100 }`. */
export type DrawingValues = Record<string, number>;

/** One drawing a row can do: a turtle block, by its name without the plugin, and its slots with their starting numbers. */
type DrawingCommand = { command: string; starts: DrawingValues };

// v3's graphics and pen rows (PhraseMakerUtils MATRIXGRAPHICS and MATRIXGRAPHICS2), as our turtle blocks,
// starting at the turtle blocks' own defaults.
export const DRAWING_COMMANDS: readonly DrawingCommand[] = [
  { command: 'forward', starts: { steps: 100 } },
  { command: 'back', starts: { steps: 100 } },
  { command: 'right', starts: { degrees: 90 } },
  { command: 'left', starts: { degrees: 90 } },
  { command: 'set-heading', starts: { degrees: 0 } },
  { command: 'set-color', starts: { color: 0 } },
  { command: 'set-shade', starts: { shade: 50 } },
  { command: 'set-hue', starts: { hue: 0 } },
  { command: 'set-grey', starts: { grey: 100 } },
  { command: 'set-translucency', starts: { translucency: 50 } },
  { command: 'set-pen-size', starts: { size: 5 } },
  { command: 'arc', starts: { angle: 90, radius: 100 } },
  { command: 'set-xy', starts: { x: 0, y: 0 } },
];

const TURTLE_PREFIX = 'turtle.';

/** The starting numbers of a drawing, or undefined for a command that isn't one. */
export function startingValues(command: string): DrawingValues | undefined {
  return DRAWING_COMMANDS.find((drawing) => drawing.command === command)?.starts;
}

/** The turtle block's full name for a drawing, like `turtle.forward`. */
export function drawingBlockName(command: string): string {
  return `${TURTLE_PREFIX}${command}`;
}

/** The drawing a turtle block does, by its full name, or undefined when it isn't one a row can do. */
export function drawingOfBlock(blockName: string): string | undefined {
  if (!blockName.startsWith(TURTLE_PREFIX)) return undefined;
  const command = blockName.slice(TURTLE_PREFIX.length);
  return startingValues(command) === undefined ? undefined : command;
}
