import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectSlotValue } from '@rbs/plugin-api';

// A big project is cut here, so a question to the model stays small. The server takes up to 20000.
const MOST_CHARACTERS = 16_000;
const INDENT = '  ';

/** A block to point out in the outline, with words put after it, like the error it failed with. */
export type MarkedBlock = { block: BlockId; words: string };

function slotText(project: Project, value: ProjectSlotValue): string {
  if (isPlainObject(value) && 'block' in value && typeof value.block === 'string') {
    return `(${blockLine(project, value.block)})`;
  }
  if (isPlainObject(value) && 'asset' in value) return 'a file';
  return JSON.stringify(value);
}

// A block by its full name, then each slot's name and value, with a plugged-in Value in brackets.
function blockLine(project: Project, id: BlockId): string {
  const block = project.blocks[id];
  if (block === undefined) return '?';
  const slots = Object.entries(block.slots ?? {}).map(
    ([name, value]) => `${name}=${slotText(project, value)}`,
  );
  return [block.name, ...slots].join(' ');
}

/** What the outline is written from, and its lines so far. */
type Outline = { project: Project; marked: MarkedBlock | undefined; lines: string[] };

function addBlocks(outline: Outline, first: BlockId | undefined, depth: number): void {
  const { project, marked, lines } = outline;
  let id = first;
  while (id !== undefined) {
    const block = project.blocks[id];
    if (block === undefined) return;
    const mark = marked?.block === id ? `  <- red: ${marked.words}` : '';
    lines.push(`${INDENT.repeat(depth)}${blockLine(project, id)}${mark}`);
    for (const [mouth, top] of Object.entries(block.inside ?? {})) {
      lines.push(`${INDENT.repeat(depth + 1)}${mouth}:`);
      addBlocks(outline, top, depth + 2);
    }
    id = block.next;
  }
}

/** The project's blocks as plain text for the model: one block a line, the blocks in a mouth indented
 * under the mouth's name, and a blank line between stacks. A big project is cut short. */
export function programOutline(project: Project, marked?: MarkedBlock): string {
  const stacks = project.stacks.map((stack) => {
    const outline: Outline = { project, marked, lines: [] };
    addBlocks(outline, stack.top, 0);
    return outline.lines.join('\n');
  });
  return stacks.join('\n\n').slice(0, MOST_CHARACTERS);
}
