// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import type { PieceDefinition, PluginContents, ToolDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { SEA_WITH_PIECES, Words } from './sea-pieces';
import { showWindow } from './window-setup';

afterEach(cleanup);

const NET: ToolDefinition = {
  name: 'net',
  title: 'sea.net',
  description: 'sea.depth.help',
  icon: 'grid',
  view: () => <Words text="the net" />,
  minWidth: 200,
  minHeight: 120,
};

// A toolbar button that counts its presses, greyed while `isOff`.
function seaWithButton(presses: string[], isOff: boolean): PluginContents {
  const button: PieceDefinition = {
    name: 'button',
    space: 'toolbar.end',
    order: 900,
    label: 'sea.count',
    icon: 'grid',
    act: () => presses.push('count'),
    watchButton: (_api, show) => {
      show(isOff ? { kind: 'greyed', why: 'sea.nothing' } : { kind: 'ready' });
      return () => undefined;
    },
  };
  return {
    ...SEA_WITH_PIECES,
    tools: [NET],
    pieces: [...(SEA_WITH_PIECES.pieces ?? []), button],
  };
}

async function showActions(isOff = false, hiddenPlugins?: ReadonlySet<string>) {
  const presses: string[] = [];
  const shown = await showWindow({ contents: seaWithButton(presses, isOff), hiddenPlugins });
  return { ...shown, presses, actions: shown.actions() };
}

test("a plugin sees the app's own actions and every plugin's, each with its words and what it is for", async () => {
  const { actions } = await showActions();

  expect(actions.list()).toEqual(
    expect.arrayContaining([
      { name: 'app.newProject', words: 'New project' },
      { name: 'tool.sea.net', words: 'Open Net', about: 'How deep the sea is.' },
      { name: 'press.sea.button', words: 'Count' },
    ]),
  );
});

test('running an action does what its button does', async () => {
  const { actions, presses } = await showActions();

  await act(async () => {
    expect(await actions.run('tool.sea.net')).toBe(true);
    expect(await actions.run('press.sea.button')).toBe(true);
  });

  expect(screen.getByText('the net')).toBeTruthy();
  expect(presses).toEqual(['count']);
});

test("a greyed button and an unknown name do nothing, and say they didn't", async () => {
  const { actions, presses } = await showActions(true);

  expect(await actions.run('press.sea.button')).toBe(false);
  expect(await actions.run('tool.sea.boat')).toBe(false);
  expect(presses).toEqual([]);
});

test("a hidden plugin's actions are not listed", async () => {
  const { actions } = await showActions(false, new Set(['sea']));

  expect(actions.list().filter(({ name }) => name.includes('.sea.'))).toEqual([]);
});

test('rename gives the open project a new title', async () => {
  const { actions, program } = await showActions();

  await act(() => actions.rename('Sunny day'));

  expect(program.read().title).toBe('Sunny day');
});

test('a plugin plays from a block, and hears that one is never reached or takes no time', async () => {
  const { actions } = await showActions();

  expect(await actions.playFrom('b1')).toBe(true);
  expect(await actions.playFrom('loose')).toBe(false);
  expect(await actions.playFrom('quick')).toBe(true);
  expect(await actions.playFrom('quick', { isLooping: true })).toBe(false);
});

test('a plugin hears which plugins are off with their words, but not one that needs a server', async () => {
  const switchFor = (name: string, isOn: boolean) => ({
    info: {
      name,
      version: 1,
      api: 1,
      title: 'sea.title',
      description: 'sea.depth.help',
      needs: [],
    },
    isOn,
    isInPreset: false,
  });
  const switches = [switchFor('sea', false), switchFor('kite', true), switchFor('cloud', false)];
  const shown = await showWindow({ switches, hiddenPlugins: new Set(['cloud']) });

  expect(shown.actions().listOffPlugins()).toEqual([
    { name: 'sea', title: 'Sea', description: 'How deep the sea is.' },
  ]);
});
