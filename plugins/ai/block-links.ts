import type { BlockId, Project } from '@rbs/plugin-api';

// "Repeat", "repeat" and "set-color" all name a block the same way as "set color".
function asName(words: string): string {
  return words.trim().toLowerCase().replace(/\s+/g, '-');
}

/** The blocks in the project a word of an answer names, like "repeat" for every `logic.repeat`, by its short or full name. */
export function blocksNamed(project: Project, words: string): BlockId[] {
  const name = asName(words);
  if (name === '') return [];
  return Object.entries(project.blocks)
    .filter(([, block]) => block.name === name || block.name.split('.').slice(1).join('.') === name)
    .map(([id]) => id);
}
