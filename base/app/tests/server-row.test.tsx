// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { PluginInfo, ServerConnection } from '@rbs/plugin-api';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { ServerRow } from '../src/window/ServerRow';
import { keepUserSettings } from '../src/window/user-settings';

afterEach(() => {
  cleanup();
});

const WORDS = { ...english, ask: { title: 'Ask' }, planet: { title: 'Planet' } };
const findText = makeFindText({}, WORDS);

function info(name: string, serverFeature?: string): PluginInfo {
  const plain = { name, version: 1, api: 2, title: `${name}.title`, description: '', needs: [] };
  return serverFeature === undefined ? plain : { ...plain, serverFeature };
}

// A stand-in for the app's connection to the server: a test sets it with `change`.
function makeConnection(first: ServerConnection) {
  let connection = first;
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
      act(() => {
        connection = next;
        for (const listener of listeners) listener();
      });
    },
  };
}

// Ask is off and needs the ai feature; Planet is on already.
function showRow(stored: Record<string, string>, first: ServerConnection) {
  const turnedOn: string[][] = [];
  const list = [
    { info: info('ask', 'ai'), isOn: false, isInPreset: false },
    { info: info('planet', 'planet'), isOn: true, isInPreset: true },
  ];
  const switches = {
    list,
    turnOn: (plugins: readonly string[]) => turnedOn.push([...plugins]),
    turnOff: () => undefined,
  };
  const userSettings = keepUserSettings({ writeUserSetting: () => Promise.resolve() }, stored);
  const connection = makeConnection(first);
  render(
    <ServerRow
      userSettings={userSettings}
      pluginSwitches={switches}
      serverConnection={connection}
      findText={findText}
    />,
  );
  return { turnedOn, userSettings, connection };
}

const statusText = () => screen.getByRole('status').textContent;

test('with no address, the row says you are working on your own, and has no Check button', () => {
  showRow({}, { kind: 'off' });

  expect(screen.getByRole('textbox', { name: 'Server address' })).toHaveProperty(
    'placeholder',
    'http://localhost:8787',
  );
  expect(statusText()).toBe('Working on your own.');
  expect(screen.queryByRole('button', { name: 'Check' })).toBeNull();
});

test('a saved address shows Connecting, then the features once the server says hello', () => {
  const { connection } = showRow(
    { 'app.serverAddress': 'http://localhost:8787' },
    { kind: 'connecting' },
  );
  expect(statusText()).toBe('Connecting…');

  connection.change({ kind: 'connected', features: ['ai', 'planet'] });

  expect(statusText()).toBe('Connected: this server offers Ask, Planet.');
});

test('a lost connection says so, and that it is trying again', () => {
  const { connection } = showRow(
    { 'app.serverAddress': 'http://localhost:8787' },
    { kind: 'connected', features: [] },
  );

  connection.change({ kind: 'lost', features: [] });

  expect(statusText()).toBe('Lost connection, trying again. Check that the server is running.');
});

test('something that is not a web address says so', () => {
  showRow({ 'app.serverAddress': 'localhost' }, { kind: 'off' });

  expect(statusText()).toBe("That isn't a web address. It starts with http:// or https://.");
});

test('Turn on is hidden until connected, then turns on only the plugins that are off', () => {
  const { turnedOn, connection } = showRow(
    { 'app.serverAddress': 'http://localhost:8787' },
    { kind: 'connecting' },
  );
  expect(screen.queryByRole('button', { name: /^Turn on/ })).toBeNull();

  connection.change({ kind: 'connected', features: ['ai', 'planet'] });
  fireEvent.click(screen.getByRole('button', { name: 'Turn on Ask' }));

  expect(turnedOn).toEqual([['ask']]);
});

test('a server that offers nothing shows no Turn on button', () => {
  showRow({ 'app.serverAddress': 'http://localhost:8787' }, { kind: 'connected', features: [] });

  expect(screen.queryByRole('button', { name: /^Turn on|^Everything/ })).toBeNull();
});

test('typing a new address keeps it for this user', () => {
  const { userSettings } = showRow(
    { 'app.serverAddress': 'http://localhost:8787' },
    { kind: 'connected', features: ['ai'] },
  );

  fireEvent.change(screen.getByRole('textbox', { name: 'Server address' }), {
    target: { value: 'http://localhost:9000' },
  });

  expect(userSettings.read()['app.serverAddress']).toBe('http://localhost:9000');
});
