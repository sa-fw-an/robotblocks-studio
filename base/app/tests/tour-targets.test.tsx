// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow, SEA_WITH_PIECES } from './window-setup';

afterEach(cleanup);

function targets(): (string | undefined)[] {
  return [...document.querySelectorAll<HTMLElement>('[data-rbs-target]')].map(
    (element) => element.dataset.rbsTarget,
  );
}

test('a tour finds every space, every piece and every tool window by its name, not by page structure', async () => {
  const contents = {
    ...SEA_WITH_PIECES,
    tools: [{ name: 'net', title: 'sea.net', view: () => null, minWidth: 100, minHeight: 100 }],
  };
  const shown = await showWindow({ contents });
  act(() => {
    shown.toolStore.open('sea.net');
  });

  expect(targets()).toEqual(
    expect.arrayContaining([
      'toolbar',
      'run.controls',
      'palette.bar',
      'workspace',
      'stage',
      'side.panels',
      'status.bar',
      'sea.boat',
      'sea.harbour',
      'sea.waves',
      'sea.log',
      'sea.tide',
      'tool.sea.net',
    ]),
  );
});
