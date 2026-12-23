// @vitest-environment happy-dom
import { act, cleanup, renderHook, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PieceDefinition, PluginInfo, ServerConnection } from '@rbs/plugin-api';
import { useHiddenPlugins } from '../src/window/hidden-plugins';
import { SEA_WITH_PIECES } from './sea-pieces';
import { showWindow } from './window-setup';

afterEach(cleanup);

function info(name: string, serverFeature?: string): PluginInfo {
  const plain = { name, version: 1, api: 2, title: `${name}.title`, description: '', needs: [] };
  return serverFeature === undefined ? plain : { ...plain, serverFeature };
}

const PLUGINS = [info('sea'), info('ask', 'ai'), info('planet', 'planet')];

// A stand-in for the app's connection to the server: a test sets it with `change`.
function makeServer() {
  let connection: ServerConnection = { kind: 'off' };
  const listeners = new Set<() => void>();
  return {
    connection: () => connection,
    watchConnection(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change(next: ServerConnection) {
      connection = next;
      for (const listener of listeners) listener();
    },
  };
}

test.each<[string, ServerConnection, string[]]>([
  ['no address is set', { kind: 'off' }, ['ask', 'planet']],
  ['the server has not answered yet', { kind: 'connecting' }, ['ask', 'planet']],
  ['the server never answered', { kind: 'lost', features: [] }, ['ask', 'planet']],
  ['the server offers one of them', { kind: 'connected', features: ['ai'] }, ['planet']],
  ['the server is lost after offering one', { kind: 'lost', features: ['ai'] }, ['planet']],
])('when %s, the plugins whose feature is not offered are hidden', (_when, connection, hidden) => {
  const server = makeServer();
  const { result } = renderHook(() => useHiddenPlugins(PLUGINS, server));

  act(() => {
    server.change(connection);
  });

  expect([...result.current]).toEqual(hidden);
});

const boat: PieceDefinition = {
  name: 'boat',
  space: 'toolbar.end',
  order: 400,
  label: 'sea.boat',
  icon: 'compass',
  act: () => undefined,
};

test('a hidden plugin has no button in the toolbar', async () => {
  const contents = { ...SEA_WITH_PIECES, pieces: [boat] };
  await showWindow({ contents });
  expect(screen.getByRole('button', { name: 'Boat' })).toBeTruthy();
  cleanup();

  await showWindow({ contents, hiddenPlugins: new Set(['sea']) });

  expect(screen.queryByRole('button', { name: 'Boat' })).toBeNull();
});
