import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { checkProject, SOUND_BLOCKS } from '../../ai/project-check.ts';
import { readProject } from '../../ai/project-reader.ts';
import { projectWith, startWithNote, TEST_SPECS } from './test-blocks.ts';

function check(project: unknown): string[] {
  return checkProject(TEST_SPECS, readProject(project) ?? []);
}

test('a start stack with a sounding note has no problems', () => {
  expect(check(startWithNote('sol', 4))).toEqual([]);
});

test('no start block, and loose blocks under none, are problems', () => {
  const problems = check(
    projectWith(['f'], { f: { name: 'turtle.forward', slots: { steps: 100 } } }),
  );

  expect(problems).toEqual([
    'There is no start block, so nothing plays when you press Play.',
    'A stack starting with "forward" is not inside a start or action block, so it never runs.',
  ]);
});

test('a note with nothing to sound, an empty slot and an unknown block are each found', () => {
  const problems = check(
    projectWith(['s'], {
      s: { name: 'logic.start', inside: { do: 'n' } },
      n: { name: 'music.note', slots: { value: '1/4' }, next: 'f' },
      f: { name: 'turtle.forward', slots: { steps: null }, next: 'x' },
      x: { name: 'robot.dance' },
    }),
  );

  expect(problems).toEqual([
    'A note block has no pitch or drum inside it, so it is silent.',
    'The "forward" block has an empty slot.',
    'The plugin of the block "robot.dance" is off or unknown, so the block does nothing.',
  ]);
});

test('an action used but never made, and one made but never used, are found by name', () => {
  const problems = check(
    projectWith(['s', 'a'], {
      s: { name: 'logic.start', inside: { do: 'd' } },
      d: { name: 'logic.do', slots: { name: 'Chorus' } },
      a: { name: 'logic.action', slots: { name: 'verse' } },
    }),
  );

  expect(problems).toEqual([
    'An action named "chorus" is used but never defined.',
    'The action "verse" is defined but never used.',
  ]);
});

test('an action is matched as the app does: by any spaces, and as action when never named', () => {
  const problems = check(
    projectWith(['s', 'a', 'b'], {
      s: { name: 'logic.start', inside: { do: 'd' } },
      d: { name: 'logic.do', slots: { name: 'my verse' }, next: 'e' },
      e: { name: 'logic.do' },
      a: { name: 'logic.action', slots: { name: 'My  verse' } },
      b: { name: 'logic.action' },
    }),
  );

  expect(problems).toEqual([]);
});

test('a note that calls an action is not said to be silent', () => {
  const problems = check(
    projectWith(['s', 'a'], {
      s: { name: 'logic.start', inside: { do: 'n' } },
      n: { name: 'music.note', slots: { value: '1/4' }, inside: { play: 'd' } },
      d: { name: 'logic.do', slots: { name: 'chord' } },
      a: { name: 'logic.action', slots: { name: 'chord' }, inside: { do: 'p' } },
      p: { name: 'music.pitch', slots: { pitch: 'sol', octave: 4 } },
    }),
  );

  expect(problems).toEqual([]);
});

// The commands of a plugin that go inside a note, by the code of their files, as the server imports nothing from the app.
function commandsForNotes(plugin: string): string[] {
  const folder = new URL(`../../../plugins/${plugin}/blocks/`, import.meta.url);
  return readdirSync(folder).flatMap((file) => {
    const code = readFileSync(new URL(file, folder), 'utf8');
    const isForNotes = /shape: 'command'/.test(code) && /belongsInside: \['music\.note'/.test(code);
    return isForNotes ? [`${plugin}.${file.replace('.ts', '')}`] : [];
  });
}

test('the blocks that sound are the commands of music and drums that go inside a note', () => {
  const commands = ['music', 'drums'].flatMap(commandsForNotes);

  expect([...SOUND_BLOCKS].sort()).toEqual(commands.sort());
});

test('only the first 20 problems are told', () => {
  const tops = Array.from({ length: 50 }, (_item, index) => `b${index}`);
  const blocks = Object.fromEntries(tops.map((top) => [top, { name: 'robot.dance' }]));

  expect(check(projectWith(tops, blocks))).toHaveLength(20);
});
