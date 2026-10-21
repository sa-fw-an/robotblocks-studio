import { expect, test } from 'vitest';
import { connectProgram } from '../src/index';
import type { ProjectUpdate } from '../src/index';
import { addSwim, makeProgram, messagesDelivered, startSea } from './test-base';

async function connectSea() {
  const kernel = await startSea();
  const program = makeProgram(kernel);
  return { program, source: connectProgram(program, kernel.messages) };
}

test('a listener hears each edit step with the blocks it added', async () => {
  const { source } = await connectSea();
  const heard: ProjectUpdate[] = [];
  source.subscribe((update) => heard.push(update));

  source.apply(addSwim('b1'));
  await messagesDelivered();

  expect(heard).toEqual([
    {
      kind: 'changed',
      change: { label: 'Add swim', source: 'user', added: ['b1'], removed: [], changed: [] },
    },
  ]);
});

test('undo is heard as a change with the source undo', async () => {
  const { source } = await connectSea();
  source.apply(addSwim('b1'));
  await messagesDelivered();
  const heard: ProjectUpdate[] = [];
  source.subscribe((update) => heard.push(update));

  source.undo();
  await messagesDelivered();

  expect(heard).toMatchObject([{ kind: 'changed', change: { source: 'undo', removed: ['b1'] } }]);
});

test('opening a project is heard as opened', async () => {
  const { program, source } = await connectSea();
  const saved = program.save();
  const heard: ProjectUpdate[] = [];
  source.subscribe((update) => heard.push(update));

  program.open(saved);
  await messagesDelivered();

  expect(heard).toEqual([{ kind: 'opened' }]);
});

test('a listener that stopped listening hears nothing more', async () => {
  const { source } = await connectSea();
  const heard: ProjectUpdate[] = [];
  const stopListening = source.subscribe((update) => heard.push(update));

  stopListening();
  source.apply(addSwim('b1'));
  await messagesDelivered();

  expect(heard).toEqual([]);
});

test('each edit step gives a new project object, so a view can tell it changed', async () => {
  const { source } = await connectSea();
  const before = source.read();

  source.apply(addSwim('b1'));

  expect(source.read()).not.toBe(before);
  expect(source.read().blocks.b1?.name).toBe('sea.swim');
});

test('a drag holding several changes is one step, so one undo puts it all back', async () => {
  const { source } = await connectSea();
  source.apply(addSwim('b1'));
  source.apply({
    label: 'Add swim below',
    source: 'user',
    changes: [
      { kind: 'addBlock', id: 'b2', block: { name: 'sea.swim', slots: { far: 4 } } },
      { kind: 'setLink', parent: 'b1', place: { kind: 'next' }, after: 'b2' },
    ],
    focus: ['b2'],
  });
  const beforeDrag = source.read();

  source.apply({
    label: 'Move swim',
    source: 'user',
    changes: [
      { kind: 'setLink', parent: 'b1', place: { kind: 'next' }, before: 'b2' },
      { kind: 'addStack', index: 1, stack: { top: 'b2', x: 50, y: 20 } },
    ],
    focus: ['b2'],
  });
  source.undo();

  expect(source.read()).toEqual(beforeDrag);
});
