/** The app's connection to the server: no address, opening, open with the features the server offers, or lost and trying again.
 * A lost one keeps the features this address offered before, or none if it never answered. */
export type ServerConnection =
  | { kind: 'off' }
  | { kind: 'connecting' }
  | { kind: 'connected'; features: readonly string[] }
  | { kind: 'lost'; features: readonly string[] };

/** The features the server offers, or offered before the connection was lost: what the window shows plugins for. */
export function offeredFeatures(connection: ServerConnection): readonly string[] {
  return 'features' in connection ? connection.features : [];
}

/** Where the shared server is. Some plugins call it, like for sharing projects; they switch off without one. */
export type ServerApi = {
  /** The server's address, like `http://localhost:8787`, with no slash at the end. Null when none is set. */
  address(): string | null;
  /** The connection to the server now. The app keeps it open by itself, and opens a new one when the address changes. */
  connection(): ServerConnection;
  /** Calls `listener` each time the connection changes. Gives back a function that stops listening. */
  watchConnection(listener: () => void): () => void;
};
