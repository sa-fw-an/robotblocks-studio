import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test('a plugin opens its own tool by short name, and the base gets the full name', async () => {
  const opened: string[] = [];
  const base = makeBaseStandIns();
  base.tools.open = (fullName, options) => {
    opened.push(`${fullName} from ${options?.openedFrom ?? 'nowhere'}`);
  };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  kernel.apiFor('sea').tools.open('net');
  kernel.apiFor('sea').tools.open('net', { openedFrom: 'b1' });

  expect(opened).toEqual(['sea.net from nowhere', 'sea.net from b1']);
});

test('a plugin shows a block through the base, by its id', async () => {
  const shown: string[] = [];
  const base = makeBaseStandIns();
  base.tools.showBlock = (id) => shown.push(id);
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  kernel.apiFor('sea').tools.showBlock('b1');

  expect(shown).toEqual(['b1']);
});

test('a plugin presses Play through the base, and hears whether a run started', async () => {
  let presses = 0;
  const base = makeBaseStandIns();
  base.tools.play = () => {
    presses += 1;
    return Promise.resolve(true);
  };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  const hasStarted = await kernel.apiFor('sea').tools.play();

  expect(hasStarted).toBe(true);
  expect(presses).toBe(1);
});
