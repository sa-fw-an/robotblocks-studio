import type { EditStep, Project } from '@rbs/plugin-api';
import { addStackStep } from './new-stack';
import type { NewBlock } from './services';

// The word, or the word with the first free number after it, so no two actions share a name (v3's save).
function freeActionName(project: Project, word: string): string {
  const taken = new Set<string>();
  for (const block of Object.values(project.blocks)) {
    const name = block.slots?.name;
    if (block.name === 'logic.action' && typeof name === 'string') taken.add(name.toLowerCase());
  }
  let name = word;
  for (let number = 1; taken.has(name.toLowerCase()); number++) name = `${word}${String(number)}`;
  return name;
}

/** One edit step that adds a `logic.action` named after the word, holding the blocks, as a new stack (v3's save as action). */
export function addActionStep(
  project: Project,
  word: string,
  blocks: readonly NewBlock[],
  label: string,
): EditStep {
  const action: NewBlock = {
    name: 'logic.action',
    slots: { name: freeActionName(project, word) },
    inside: { do: [...blocks] },
  };
  return addStackStep(project, [action], label);
}
