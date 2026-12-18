import type { BlocksApi, Project } from '@rbs/plugin-api';
import { codeShapesOf } from './code-shapes';
import { joinCode, writeCode } from './write-code';

// Sol, then seven notes stepping up the scale and seven stepping back down.
const STEPS_EACH_WAY = 7;

// The example as blocks, so the code is written by the same writer as any project's.
function exampleProject(): Project {
  return {
    format: 1,
    id: 'example',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'start', x: 0, y: 0 }],
    blocks: {
      start: { name: 'logic.start', inside: { do: 'first' } },
      first: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'sol' }, next: 'up' },
      sol: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
      up: {
        name: 'logic.repeat',
        slots: { times: STEPS_EACH_WAY },
        inside: { do: 'upNote' },
        next: 'down',
      },
      upNote: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'upStep' } },
      upStep: { name: 'music.step-pitch', slots: { steps: 1 } },
      down: { name: 'logic.repeat', slots: { times: STEPS_EACH_WAY }, inside: { do: 'downNote' } },
      downNote: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'downStep' } },
      downStep: { name: 'music.step-pitch', slots: { steps: -1 } },
    },
  };
}

/** The example program as code: a scale up from sol and back down. A block whose plugin is off shows as a `// !` line. */
export function writeExampleProgram(blocks: BlocksApi, cantShowWords: string): string {
  return joinCode(writeCode(exampleProject(), codeShapesOf(blocks), cantShowWords));
}
