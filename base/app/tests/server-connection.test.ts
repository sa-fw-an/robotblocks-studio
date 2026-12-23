import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeServerConnector } from '../src/server-connection';

type Listener = (event: { data: string }) => void;

// Every stand-in stream the connector opened, oldest first.
let opened: FakeEventSource[] = [];

// Stands in for the browser's EventSource: a test makes the server say something with `say`.
class FakeEventSource {
  url: string;
  isClosed = false;
  listeners = new Map<string, Listener[]>();
  constructor(url: string) {
    this.url = url;
    opened.push(this);
  }
  addEventListener(name: string, listener: Listener): void {
    this.listeners.set(name, [...(this.listeners.get(name) ?? []), listener]);
  }
  close(): void {
    this.isClosed = true;
  }
  say(name: string, data = ''): void {
    for (const listener of this.listeners.get(name) ?? []) listener({ data });
  }
}

beforeEach(() => {
  opened = [];
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', FakeEventSource);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const HELLO = '{"features":["ai","planet"]}';

function connectedTo(address: string) {
  const connector = makeServerConnector();
  connector.connectTo(address);
  vi.advanceTimersByTime(500);
  opened.at(-1)?.say('hello', HELLO);
  return connector;
}

test('a new address shows Connecting, then opens one stream at /events', () => {
  const connector = makeServerConnector();

  connector.connectTo('http://localhost:8787');

  expect(connector.connection()).toEqual({ kind: 'connecting' });
  vi.advanceTimersByTime(500);
  expect(opened.map((stream) => stream.url)).toEqual(['http://localhost:8787/events']);
});

test("the server's hello makes the connection connected, with its features", () => {
  const connector = connectedTo('http://localhost:8787');

  expect(connector.connection()).toEqual({ kind: 'connected', features: ['ai', 'planet'] });
});

test('typing an address letter by letter opens one stream, for the last address', () => {
  const connector = makeServerConnector();

  connector.connectTo('http://localhost:8');
  connector.connectTo('http://localhost:87');
  connector.connectTo('http://localhost:8787');
  vi.advanceTimersByTime(500);

  expect(opened.map((stream) => stream.url)).toEqual(['http://localhost:8787/events']);
});

test('pings keep the connection; a minute with no word from the server loses it', () => {
  const connector = connectedTo('http://localhost:8787');

  vi.advanceTimersByTime(50_000);
  opened[0]?.say('ping');
  vi.advanceTimersByTime(50_000);
  expect(connector.connection().kind).toBe('connected');

  vi.advanceTimersByTime(10_000);
  expect(connector.connection()).toEqual({ kind: 'lost', features: ['ai', 'planet'] });
  expect(opened[0]?.isClosed).toBe(true);
});

test('a lost connection tries again by itself, waiting longer after each failed try', () => {
  const connector = connectedTo('http://localhost:8787');

  opened[0]?.say('error');
  vi.advanceTimersByTime(2000);
  opened[1]?.say('error');
  vi.advanceTimersByTime(2000);

  expect(connector.connection()).toEqual({ kind: 'lost', features: ['ai', 'planet'] });
  expect(opened).toHaveLength(2);
  vi.advanceTimersByTime(2000);
  expect(opened).toHaveLength(3);
});

test('a lost connection that comes back is connected again', () => {
  const connector = connectedTo('http://localhost:8787');

  opened[0]?.say('error');
  vi.advanceTimersByTime(2000);
  opened[1]?.say('hello', HELLO);

  expect(connector.connection().kind).toBe('connected');
});

test('a hello that is not JSON counts as a lost connection', () => {
  const connector = makeServerConnector();
  connector.connectTo('http://localhost:8787');
  vi.advanceTimersByTime(500);

  opened[0]?.say('hello', 'not json');

  expect(connector.connection()).toEqual({ kind: 'lost', features: [] });
});

test('a changed address closes the old stream and opens a new one', () => {
  const connector = connectedTo('http://localhost:8787');

  connector.connectTo('http://localhost:9000');
  vi.advanceTimersByTime(500);

  expect(opened[0]?.isClosed).toBe(true);
  expect(opened[1]?.url).toBe('http://localhost:9000/events');
});

test('no address closes the stream: working on your own', () => {
  const connector = connectedTo('http://localhost:8787');

  connector.connectTo(null);

  expect(connector.connection()).toEqual({ kind: 'off' });
  expect(opened[0]?.isClosed).toBe(true);
});

test('a watcher hears each change, and stops hearing once it stops watching', () => {
  const connector = makeServerConnector();
  const heard: string[] = [];
  const stop = connector.watchConnection(() => heard.push(connector.connection().kind));

  connector.connectTo('http://localhost:8787');
  stop();
  connector.connectTo(null);

  expect(heard).toEqual(['connecting']);
});
