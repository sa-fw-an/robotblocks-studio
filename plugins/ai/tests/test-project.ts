import type { Project, ProjectBlock } from '@rbs/plugin-api';

/** A project of these blocks, with a stack for each top block given. */
function projectOf(blocks: Record<string, ProjectBlock>, tops: string[]): Project {
  const project = { format: 1, id: 'p1', title: '', created: '', modified: '', app: '' };
  const stacks = tops.map((top) => ({ top, x: 0, y: 0 }));
  return { ...project, plugins: [], settings: {}, pluginData: {}, assets: [], stacks, blocks };
}

/** A start holding a repeat of one note, with a plugged-in random as the repeat's count. */
export const MELODY = projectOf(
  {
    s1: { name: 'logic.start', inside: { do: 'r1' } },
    r1: { name: 'logic.repeat', slots: { times: { block: 'v1' } }, inside: { do: 'n1' } },
    v1: { name: 'logic.random', slots: { min: 1, max: 4 } },
    n1: { name: 'music.note', slots: { value: '1/4' }, next: 'n2' },
    n2: { name: 'music.note', slots: {} },
    d1: { name: 'turtle.forward', slots: { steps: 100 } },
  },
  ['s1', 'd1'],
);
