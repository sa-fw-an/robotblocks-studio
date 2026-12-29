import { assetIdOf, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectSlotValue } from '@rbs/plugin-api';
import { cutText } from './chat-history';

// A big project is cut here, so a question to the model stays small. The server takes up to 20000.
const MOST_CHARACTERS = 16_000;
const INDENT = '  ';

function slotText(project: Project, value: ProjectSlotValue): string {
  const plugged = pluggedBlockId(value);
  if (plugged !== undefined) return `(${blockLine(project, plugged)})`;
  if (assetIdOf(value) !== undefined) return 'a file';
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

// The lines of a chain, from its first block down.
function chainLines(project: Project, first: BlockId | undefined, depth: number): string[] {
  const lines: string[] = [];
  let id = first;
  while (id !== undefined) {
    const block = project.blocks[id];
    if (block === undefined) return lines;
    lines.push(`${INDENT.repeat(depth)}${blockLine(project, id)}`);
    for (const [mouth, top] of Object.entries(block.inside ?? {})) {
      lines.push(`${INDENT.repeat(depth + 1)}${mouth}:`);
      lines.push(...chainLines(project, top, depth + 2));
    }
    id = block.next;
  }
  return lines;
}

/** The project's blocks as plain text for the model: one block a line, the blocks in a mouth indented
 * under the mouth's name, and a blank line between stacks. A big project is cut short. */
export function programOutline(project: Project): string {
  const stacks = project.stacks.map((stack) => chainLines(project, stack.top, 0).join('\n'));
  return cutText(stacks.join('\n\n'), MOST_CHARACTERS);
}
