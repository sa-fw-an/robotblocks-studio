import type { Project } from '@rbs/plugin-api';

/** The word, or the word with the first free number after it, so no two actions share a name (v3's save). */
export function freeActionName(project: Project, word: string): string {
  const taken = new Set<string>();
  for (const block of Object.values(project.blocks)) {
    const name = block.slots?.name;
    if (block.name === 'logic.action' && typeof name === 'string') taken.add(name.toLowerCase());
  }
  let name = word;
  for (let number = 1; taken.has(name.toLowerCase()); number++) name = `${word}${String(number)}`;
  return name;
}
