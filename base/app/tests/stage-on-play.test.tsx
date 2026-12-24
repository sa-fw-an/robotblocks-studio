// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { PluginContents } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { SEA_WITH_PIECES, addStart } from './sea-pieces';
import { fakePhoneScreen, matchOnly } from './window-fakes';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const NET_TOOL = {
  name: 'net',
  title: 'sea.net',
  icon: 'grid',
  view: () => null,
  minWidth: 200,
  minHeight: 120,
} as const;

// Its stage piece says when a run has given it something to see.
const SEA: PluginContents = {
  ...SEA_WITH_PIECES,
  messages: [...(SEA_WITH_PIECES.messages ?? []), 'drew'],
  pieces: SEA_WITH_PIECES.pieces?.map((piece) =>
    piece.space === 'stage' ? { ...piece, shownOn: 'sea.drew' } : piece,
  ),
};

type Shown = Awaited<ReturnType<typeof showWindow>>;

async function draw({ kernel }: Shown): Promise<void> {
  await act(async () => {
    kernel.apiFor('sea').messages.send('sea.drew', null);
    await Promise.resolve();
  });
}

function phoneView(): string | undefined {
  return document.querySelector<HTMLElement>('.rbs-window')?.dataset.phoneView;
}

function openTab(name: string): void {
  fireEvent.click(screen.getByRole('tab', { name }));
}

async function press(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
    await Promise.resolve();
  });
}

// A phone with a project that Play can start.
async function showPhone(options: Parameters<typeof showWindow>[0] = {}) {
  fakePhoneScreen();
  const shown = await showWindow({ contents: SEA, ...options });
  act(() => {
    shown.program.apply(addStart('b1'));
  });
  return shown;
}

test('on a phone, Play on the blocks shows the stage, and its tab is the chosen one', async () => {
  const shown = await showPhone();
  const play = screen.getByRole('button', { name: 'Play' });
  play.focus();

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBe('stage');
  expect(screen.getByRole('tab', { name: 'Stage' }).getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement?.closest('.rbs-run')).not.toBeNull();
});

test("a plugin's api.tools.play, like a shared link's Play, shows the stage too", async () => {
  const shown = await showPhone();

  await act(async () => {
    await shown.run.play();
  });
  await draw(shown);

  expect(phoneView()).toBe('stage');
});

test('a block that fails brings the blocks back and shows that block', async () => {
  const shown = await showPhone();
  await press('Play');
  await draw(shown);

  act(() => {
    shown.fail('b1');
  });

  expect(phoneView()).toBe('blocks');
  expect(shown.shownBlocks).toEqual(['b1']);
});

test('Blocks tapped during a run stays, and so does a Stage the person tapped when a block fails', async () => {
  const shown = await showPhone();
  await press('Play');
  await draw(shown);

  openTab('Blocks');
  await press('Pause');
  await press('Resume');
  expect(phoneView()).toBe('blocks');

  openTab('Stage');
  act(() => {
    shown.fail('b1');
  });
  expect(phoneView()).toBe('stage');
});

test('the next Play shows the stage again', async () => {
  const shown = await showPhone();
  await press('Play');
  await draw(shown);
  openTab('Blocks');
  act(() => {
    shown.finish();
  });

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBe('stage');
});

test('Play with no Start block stays on the blocks', async () => {
  fakePhoneScreen();
  const shown = await showWindow({ contents: SEA });

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBe('blocks');
  expect(screen.getByText('Play needs a Start block.')).toBeTruthy();
});

test('Step stays on the blocks', async () => {
  const shown = await showPhone();

  await press('Step');
  await draw(shown);

  expect(phoneView()).toBe('blocks');
});

test('Play with Slow on stays on the blocks', async () => {
  const shown = await showPhone();
  await press('Slow');

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBe('blocks');
});

test('a tap that runs one stack stays on the blocks', async () => {
  const shown = await showPhone();

  await act(async () => {
    await shown.run.runStack('b1');
  });
  await draw(shown);

  expect(phoneView()).toBe('blocks');
});

test('Play pressed in the Tools tab stays there', async () => {
  const shown = await showPhone();
  openTab('Tools');

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBe('tools');
});

test('Play pressed while a tool covers the blocks keeps the blocks under it', async () => {
  const contents: PluginContents = { ...SEA, tools: [NET_TOOL] };
  const shown = await showPhone({ contents });
  act(() => {
    shown.toolStore.open('sea.net');
  });

  await act(async () => {
    await shown.run.play();
  });
  await draw(shown);

  expect(phoneView()).toBe('blocks');
});

test('with no plugin that has a stage, Play stays on the blocks', async () => {
  const shown = await showPhone({ contents: { ...SEA, pieces: [] } });

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBe('blocks');
});

test('Ctrl Enter in the blocks shows the stage and moves the focus there, then back when a block fails', async () => {
  const shown = await showPhone({ workspace: <button type="button" className="sea-block" /> });
  // The part of phone.css that hides the tab not shown.
  const style = document.createElement('style');
  style.textContent = `[data-phone-view='stage'] .sea-block, [data-phone-view='blocks'] #rbs-stage { visibility: hidden }`;
  document.head.append(style);
  const block = document.querySelector<HTMLElement>('.sea-block');
  block?.focus();

  await act(async () => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Enter', ctrlKey: true });
    await Promise.resolve();
  });
  await draw(shown);
  expect(phoneView()).toBe('stage');
  expect(document.activeElement?.id).toBe('rbs-stage');

  act(() => {
    shown.fail('b1');
  });
  expect(document.activeElement?.id).toBe('rbs-workspace');
  style.remove();
});

test('on a wide window Play leaves the layout alone', async () => {
  matchOnly([]);
  const shown = await showWindow({ contents: SEA });
  act(() => {
    shown.program.apply(addStart('b1'));
  });

  await press('Play');
  await draw(shown);

  expect(phoneView()).toBeUndefined();
});

test('a project that only makes sound stays on the blocks', async () => {
  await showPhone();

  await press('Play');

  expect(phoneView()).toBe('blocks');
});

test('a block that fails before anything is drawn is shown, and the person stays on the blocks for that run', async () => {
  const shown = await showPhone();
  await press('Play');

  act(() => {
    shown.fail('b1');
  });
  await draw(shown);

  expect(phoneView()).toBe('blocks');
  expect(shown.shownBlocks).toEqual(['b1']);
});
