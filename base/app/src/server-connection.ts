import { offeredFeatures } from '@rbs/plugin-api';
import type { ServerApi, ServerConnection } from '@rbs/plugin-api';

// The server pings every 25 seconds, so a minute of quiet means two pings went missing.
const QUIET_LIMIT_MS = 60_000;
// Typing an address letter by letter opens one connection when the typing stops, not one per letter.
const NEW_ADDRESS_WAIT_MS = 500;
// After a lost connection the next try waits this long, then twice as long each time, up to the longest.
const FIRST_RETRY_MS = 2000;
const LONGEST_RETRY_MS = 15_000;

/** The app's one connection to the server: plugins read it, and the App points it at the address set now. */
export type ServerConnector = Pick<ServerApi, 'connection' | 'watchConnection'> & {
  /** Closes the connection to the old address, if any, and opens one to this address. Null closes it. */
  connectTo(address: string | null): void;
};

type Link = {
  address: string | null;
  connection: ServerConnection;
  stream: EventSource | undefined;
  quietTimer: ReturnType<typeof setTimeout> | undefined;
  retryTimer: ReturnType<typeof setTimeout> | undefined;
  retryMs: number;
  listeners: Set<() => void>;
};

function show(link: Link, connection: ServerConnection): void {
  link.connection = connection;
  for (const listener of link.listeners) listener();
}

function closeStream(link: Link): void {
  link.stream?.close();
  link.stream = undefined;
  clearTimeout(link.quietTimer);
  clearTimeout(link.retryTimer);
}

// The hello comes from outside the app, so it is checked: `{ "features": ["ai", "planet"] }`.
function readFeatures(data: unknown): string[] | undefined {
  if (typeof data !== 'string') return undefined;
  try {
    const hello: unknown = JSON.parse(data);
    if (typeof hello !== 'object' || hello === null || !('features' in hello)) return undefined;
    if (!Array.isArray(hello.features)) return undefined;
    return hello.features.filter((feature): feature is string => typeof feature === 'string');
  } catch {
    // Broken JSON is a server that isn't ours: no hello was said.
    return undefined;
  }
}

// We close the stream ourselves and try again later, slower each time, so a stopped server isn't asked often.
function loseStream(link: Link): void {
  closeStream(link);
  // Each failed try says nothing new, so watchers hear "lost" once.
  if (link.connection.kind !== 'lost') {
    show(link, { kind: 'lost', features: offeredFeatures(link.connection) });
  }
  link.retryTimer = setTimeout(() => {
    openStream(link);
  }, link.retryMs);
  link.retryMs = Math.min(link.retryMs * 2, LONGEST_RETRY_MS);
}

// Any word from the server shows the connection still works; a minute of quiet means it was lost.
function waitForQuiet(link: Link): void {
  clearTimeout(link.quietTimer);
  link.quietTimer = setTimeout(() => {
    loseStream(link);
  }, QUIET_LIMIT_MS);
}

function openStream(link: Link): void {
  if (link.address === null) return;
  const stream = new EventSource(`${link.address}/events`);
  link.stream = stream;
  waitForQuiet(link);
  stream.addEventListener('hello', (event) => {
    const features = readFeatures(event.data);
    if (features === undefined) {
      loseStream(link);
      return;
    }
    link.retryMs = FIRST_RETRY_MS;
    waitForQuiet(link);
    show(link, { kind: 'connected', features });
  });
  stream.addEventListener('ping', () => {
    waitForQuiet(link);
  });
  stream.addEventListener('error', () => {
    loseStream(link);
  });
}

/** Makes the app's connection to the server, closed until `connectTo` gives it an address. */
export function makeServerConnector(): ServerConnector {
  const link: Link = {
    address: null,
    connection: { kind: 'off' },
    stream: undefined,
    quietTimer: undefined,
    retryTimer: undefined,
    retryMs: FIRST_RETRY_MS,
    listeners: new Set(),
  };
  return {
    connection: () => link.connection,
    watchConnection(listener) {
      link.listeners.add(listener);
      return () => {
        link.listeners.delete(listener);
      };
    },
    connectTo(address) {
      if (address === link.address) return;
      closeStream(link);
      link.address = address;
      link.retryMs = FIRST_RETRY_MS;
      if (address === null) {
        show(link, { kind: 'off' });
        return;
      }
      show(link, { kind: 'connecting' });
      link.retryTimer = setTimeout(() => {
        openStream(link);
      }, NEW_ADDRESS_WAIT_MS);
    },
  };
}
