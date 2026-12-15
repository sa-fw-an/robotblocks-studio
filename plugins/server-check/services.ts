/** Why a server feature can't be used: no server address is set, the server does not answer, or it lacks the feature. */
export type OffReason = 'noAddress' | 'noAnswer' | 'featureOff';

/** Whether one server feature can be used now, with the server's address, or why not. */
export type FeatureCheck = { isOn: true; address: string } | { isOn: false; reason: OffReason };

/** What to send in one call: a JSON body, which makes it a POST, and how long to wait for the answer. */
export type ServerRequest = { body?: object; waitMs: number };

/** The server's JSON answer, or its error code. `no-answer` means no server, a timeout or a broken answer. */
export type ServerAnswer = { isOk: true; value: unknown } | { isOk: false; error: string };

/** The `server-check` service: asks the shared server what it offers, so a plugin can switch off and say why. */
export type ServerCheckService = {
  /** Whether the server answers and has this feature, like `ai`. A good answer is kept for a minute, so the server is not asked on every check. */
  checkFeature(feature: string): Promise<FeatureCheck>;
  /** Words in the app's language that say why a feature is off, to show in a tool or a notification. */
  whyOff(reason: OffReason): string;
  /** Calls one route of the server at the address set now, like `/planet/projects`. Never throws. */
  call(path: string, request: ServerRequest): Promise<ServerAnswer>;
};
