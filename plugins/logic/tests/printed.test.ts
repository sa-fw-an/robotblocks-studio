import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import { findPrintedLine } from '../printed-line';
import type { LogicService } from '../services';
import { makeFakeWorld } from './fake-ctx';

async function startLogic() {
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
  return kernel.apiFor(info.name);
}

// Messages are delivered after the sender's current step (03 §7).
function waitForMessages(): Promise<void> {
  return new Promise((resolve) => {
    queueMicrotask(resolve);
  });
}

test('the status bar piece shows the last printed text', async () => {
  const api = await startLogic();

  api.messages.send('logic.printed', { text: '1', thread: 1 });
  api.messages.send('logic.printed', { text: '11', thread: 2 });
  await waitForMessages();

  expect(findPrintedLine(api).read()).toBe('11');
});

test('Play clears the printed text', async () => {
  const api = await startLogic();
  api.messages.send('logic.printed', { text: 'hello', thread: 1 });
  await waitForMessages();

  contents.run?.reset?.(api, { isHeadless: false });

  expect(findPrintedLine(api).read()).toBe('');
});

test("the logic service prints for another plugin's block, in that block's thread", async () => {
  const api = await startLogic();
  const world = makeFakeWorld();

  api.services.get<LogicService>('logic').print(world.ctx, '[1,2]');

  expect(world.sent).toEqual([{ name: 'logic.printed', data: { text: '[1,2]', thread: 1 } }]);
});

test('a headless run, like an export, leaves the printed text on screen alone', async () => {
  const api = await startLogic();
  api.messages.send('logic.printed', { text: 'hello', thread: 1 });
  await waitForMessages();

  contents.run?.reset?.(api, { isHeadless: true });

  expect(findPrintedLine(api).read()).toBe('hello');
});
