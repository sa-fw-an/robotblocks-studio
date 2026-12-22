/** Why a server feature can't be used: no server address is set, the server does not answer, or it lacks the feature. */
export type OffReason = 'noAddress' | 'noAnswer' | 'featureOff';

/** Whether one server feature can be used now, with the server's address, or why not. */
export type FeatureCheck = { isOn: true; address: string } | { isOn: false; reason: OffReason };

/** What to send in one call: a JSON body, which makes it a POST, how long to wait for the answer, and
 * a signal that gives up on the call when it aborts, like a Stop button's. */
export type ServerRequest = { body?: object; waitMs: number; stop?: AbortSignal };

/** The server's JSON answer, or its error code. `no-answer` means no server, a timeout, a stopped call or a broken answer. */
export type ServerAnswer = { isOk: true; value: unknown } | { isOk: false; error: string };

/** The `server-check` service: says what the shared server offers, so a plugin can switch off and say why. */
export type ServerCheckService = {
  /** Whether the server has this feature, like `ai`. It answers at once from the open connection, or asks the server once while the connection is still opening or lost. */
  checkFeature(feature: string): Promise<FeatureCheck>;
  /** Calls `show` with whether this feature can be used, each time the connection opens, is lost or the address changes. Asks the server nothing. Gives back a function that stops. */
  watchFeature(feature: string, show: (check: FeatureCheck) => void): () => void;
  /** Words in the app's language that say why a feature is off, to show in a tool or a notification. */
  whyOff(reason: OffReason): string;
  /** Calls one route of the server at the address set now, like `/planet/projects`. Never throws. */
  call(path: string, request: ServerRequest): Promise<ServerAnswer>;
};
