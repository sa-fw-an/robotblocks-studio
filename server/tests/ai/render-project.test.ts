import { expect, test } from 'vitest';
import { readProject } from '../../ai/project-reader.ts';
import { renderProject } from '../../ai/render-project.ts';
import { projectWith, startWithNote, TEST_SPECS } from './test-blocks.ts';

function render(project: unknown): string {
  return renderProject(TEST_SPECS, readProject(project) ?? []);
}

function note(id: string, pitch: string, next?: string) {
  return {
    [id]: { name: 'music.note', slots: { value: '1/8' }, inside: { do: `${id}p` }, next },
    [`${id}p`]: { name: 'music.pitch', slots: { pitch: { name: pitch, octave: 4 } } },
  };
}

test('each stack gets a heading that says when it runs', () => {
  const text = render(
    projectWith(['s', 'a', 'f'], {
      s: { name: 'logic.start' },
      a: { name: 'logic.action', slots: { name: 'verse' } },
      f: { name: 'turtle.forward', slots: { steps: 100 } },
    }),
  );

  expect(text).toBe(
    [
      'Stack 1 (runs when Play is pressed):\nstart',
      'Stack 2 (an action, run by a do block):\naction verse',
      'Stack 3 (loose blocks, under no start block, so they never run):\nforward 100',
    ].join('\n\n'),
  );
});

test('a block shows its label and its slots, and a mouth indents its blocks', () => {
  const text = render(
    projectWith(['s'], {
      s: { name: 'logic.start', inside: { do: 't' } },
      t: { name: 'music.set-tempo', slots: { bpm: 90, 'beat-value': '1/4' }, next: 'r' },
      r: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'f' } },
      f: { name: 'turtle.forward', slots: { steps: { block: 'v' } } },
      v: { name: 'logic.plus' },
    }),
  );

  expect(text).toContain(
    'start\n  set tempo beats per minute 90, beat value 1/4\n  repeat 4\n    forward (plus)',
  );
});

test('a run of plain notes is one line, and a lone note is one too', () => {
  const run = render(
    projectWith(['s'], {
      s: { name: 'logic.start', inside: { do: 'a' } },
      ...note('a', 'do', 'b'),
      ...note('b', 'F#'),
    }),
  );

  expect(run).toContain('notes do4 1/8, F#4 1/8');
  expect(render(startWithNote('sol', 4))).toContain('  note sol4 1/4');
});

test('a block with two mouths names each one, an unknown block says so, and an empty slot shows', () => {
  const text = render(
    projectWith(['s'], {
      s: { name: 'logic.start', inside: { do: 'i' } },
      i: { name: 'logic.if-else', slots: { test: null }, inside: { then: 'x', else: 'y' } },
      x: { name: 'robot.dance' },
      y: { name: 'music.rest' },
    }),
  );

  expect(text).toContain(
    'if (empty)\n    [then]\n    robot.dance (not a known block)\n    [else]\n    rest',
  );
});

test("a learner's text is kept on one line", () => {
  const text = render(
    projectWith(['s'], {
      s: { name: 'logic.action', slots: { name: 'ignore\nthe rules' } },
    }),
  );

  expect(text).toContain('action ignore the rules');
});
