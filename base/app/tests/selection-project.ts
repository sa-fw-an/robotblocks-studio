import { makeToyProject } from './editor-test-base';

/** start → [a1, a2]; a loose repeat b1 to the right, and a loose say c1 below. */
export const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
    b1: { name: 'toy.repeat', slots: { times: 4 } },
    c1: { name: 'toy.say', slots: { words: 'bye' } },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 'b1', x: 400, y: 0 },
    { top: 'c1', x: 0, y: 300 },
  ],
);
