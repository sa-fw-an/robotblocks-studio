import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test('a plugin opens its own tool by short name, and the base gets the full name', async () => {
  const opened: string[] = [];
  const base = {
    ...makeBaseStandIns(),
    openTool: (fullName: string, options?: { openedFrom?: string }) => {
      opened.push(`${fullName} from ${options?.openedFrom ?? 'nowhere'}`);
    },
  };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  kernel.apiFor('sea').tools.open('net');
  kernel.apiFor('sea').tools.open('net', { openedFrom: 'b1' });

  expect(opened).toEqual(['sea.net from nowhere', 'sea.net from b1']);
});

test('a plugin shows a block through the base, by its id', async () => {
  const shown: string[] = [];
  const base = { ...makeBaseStandIns(), showBlock: (id: string) => shown.push(id) };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  kernel.apiFor('sea').tools.showBlock('b1');

  expect(shown).toEqual(['b1']);
});
