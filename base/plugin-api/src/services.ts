// The type rides along only so get<SoundService>('sound') gives back a SoundService; any text is a valid name.
/** A service's name, like `sound`. Write the service's type in the angle brackets when you ask for it (03 §6). */
export type ServiceName<Service> = string & { readonly serviceType?: Service };

/** Sharing services between plugins: "do this for me" (03 §6). */
export type ServicesApi = {
  /** Shares a service under a name this plugin owns. Only allowed during `start`. */
  provide(name: string, service: object): void;
  /** Gets a service from a plugin in `needs`. Throws if it is missing, which loading should rule out. */
  get<Service>(name: ServiceName<Service>): Service;
  /** Gets a service from a plugin in `optionalNeeds`, or undefined when that plugin is off. */
  find<Service>(name: ServiceName<Service>): Service | undefined;
};
