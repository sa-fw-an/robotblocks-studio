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
