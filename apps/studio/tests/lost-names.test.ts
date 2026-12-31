import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { findLostName } from '../../../plugins/ai/lost-names';
import { tryProgram } from '../../../plugins/ai/try-program';
import type { CodeService, PutWay } from '../../../plugins/code/services';
import { catalog } from '../src/catalog';
import { readExampleFile, readExampleList } from './example-base';
import { startTestBase } from './test-base';

const base = await startTestBase(catalog.map((entry) => entry.info.name));
const api = base.kernel.apiFor('ai');
const code = api.services.get<CodeService>('code');

const stack = (number: number, blocks: string) =>
  `async function stack${String(number)}(mouse) {\n${blocks}\n}\n`;
const clicked = (call: string) => stack(1, `await mouse.whenClicked(async () => { ${call} });`);
const action = (name: string) =>
  stack(2, `await mouse.action(${name}, async () => { await mouse.playDrum('kick'); });`);
const start = (name: string, call = '') =>
  stack(3, `await mouse.start('${name}', async () => { ${call} });`);

function lostNameIn(program: string, way: PutWay = 'replace'): string | undefined {
  const project = code.tryOut(program, way);
  if (project === undefined) throw new Error(code.findProblem(program));
  const before: Project['blocks'] = way === 'add' ? api.program.read().blocks : {};
  return findLostName(api, project, (block) => !Object.hasOwn(before, block));
}

test('a name that no block has is told, with the names there are', () => {
  expect(lostNameIn(clicked("await mouse.doAction('chord', []);") + action("'beat'"))).toBe(
    'no logic action block is called "chord". Their names are "beat"',
  );
  expect(lostNameIn(clicked("await mouse.startThread('stack3');") + start(''))).toBe(
    'no logic start block is called "stack3". None has a name',
  );
});

test('a program with a lost name goes back to the AI, though it only shows after a click', async () => {
  const program = clicked("await mouse.doAction('chord', []);") + start('');

  expect(await tryProgram(api, program, 'replace')).toEqual({
    words: 'When it runs, no logic action block is called "chord". None has a name.',
    canPut: true,
  });
});

test("an instrument the sound plugin doesn't have is told, with the ones it has", () => {
  const lost = lostNameIn(start('', "await mouse.setInstrument('sound.custom', async () => {});"));

  expect(lost).toContain('no instrument is called "sound.custom"');
  expect(lost).toContain('"sound.violin"');
});

test('a name that something may have is let through', () => {
  base.program.open(readExampleFile('twinkle-twinkle.json'));

  const programs = [
    clicked("await mouse.doAction('Beat', []);") + action("'beat'"),
    clicked("await mouse.doAction(mouse.oneOf('a', 'b'), []);"),
    clicked("await mouse.startThread('Ann 2');") + start('Ann'),
    clicked("await mouse.startThread('Bo');") + start('', "await mouse.setName('Bo');"),
    clicked("await mouse.newThread('Bo');"),
    start('', "await mouse.setInstrument('timbre.custom', async () => {});"),
  ];
  expect(programs.map((program) => lostNameIn(program))).toEqual(programs.map(() => undefined));
  expect(lostNameIn(clicked("await mouse.doAction('part1', []);"), 'add')).toBeUndefined();
});

test('any action name is let through beside an older action with a block for its name', () => {
  const blocks = {
    older: { name: 'logic.action', slots: { name: { block: 'word' } } },
    word: { name: 'logic.text', slots: { value: 'hum' } },
  };
  const older = { ...base.program.read(), stacks: [{ top: 'older', x: 0, y: 0 }], blocks };
  base.program.open(JSON.stringify(older));

  expect(lostNameIn(clicked("await mouse.doAction('Beat', []);"), 'add')).toBeUndefined();
});

test('no example has a name that leads nowhere', () => {
  const files = readExampleList().map(({ file }) => file);

  const lost = files.map((file) => {
    base.program.open(readExampleFile(file));
    return findLostName(api, base.program.read(), () => true);
  });
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter((_file, index) => lost[index] !== undefined)).toEqual([]);
});
