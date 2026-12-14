/** Why a server feature can't be used: no server address is set, the server does not answer, or it lacks the feature. */
export type OffReason = 'noAddress' | 'noAnswer' | 'featureOff';

/** Whether one server feature can be used now, with the server's address, or why not. */
export type FeatureCheck = { isOn: true; address: string } | { isOn: false; reason: OffReason };

/** The `server-check` service: asks the shared server what it offers, so a plugin can switch off and say why. */
export type ServerCheckService = {
  /** Whether the server answers and has this feature, like `ai`. A good answer is kept for a minute, so the server is not asked on every check. */
  checkFeature(feature: string): Promise<FeatureCheck>;
  /** Words in the app's language that say why a feature is off, to show in a tool or a notification. */
  whyOff(reason: OffReason): string;
};
