import type { BlockId, Project } from '@rbs/plugin-api';

/** The ways Ask can help: answer and make programs, do things in the project itself, make tunes, or talk about the project with a mentor. */
export const ASK_MODES = ['helper', 'builder', 'tune', 'reflection'] as const;

/** One of Ask's modes. */
export type AskMode = (typeof ASK_MODES)[number];

// Each of the plugin's released tool blocks opens Ask in its own mode.
const MODE_OF_BLOCK: Readonly<Record<string, AskMode>> = {
  'ai.debugger': 'helper',
  'ai.tune-maker': 'tune',
  'ai.reflection': 'reflection',
};

/** The mode Ask opens in: the one of the tool block that opened it, else Helper. */
export function modeOpenedFrom(project: Project, block: BlockId | undefined): AskMode {
  if (block === undefined) return 'helper';
  const name = project.blocks[block]?.name ?? '';
  return MODE_OF_BLOCK[name] ?? 'helper';
}
