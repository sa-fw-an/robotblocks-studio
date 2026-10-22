import type { EditStep } from './edit-steps';
import type { MessagesApi } from './messages';
import type { PlainValue } from './plain-value';
import type { Project } from './project';
import type { ServicesApi } from './services';
import type { SettingsApi } from './settings';
import type { SlotTypeName } from './slots';
import type { TextApi } from './text';
import type { TimeApi } from './time';

/** Reading the project and changing it with edit steps (05 §14). */
export type ProgramApi = {
  /** The project as it is now. Read it only: change it with `apply`. */
  read(): Project;
  /** Checks an edit step and applies all of it, or throws and changes nothing (05 §4.1). */
  apply(step: EditStep): void;
  /** Every value typed into a slot of this type, each once, so `prepare` can load what a project names (07 §10.1). */
  findSlotValues(slotType: SlotTypeName): PlainValue[];
};

/** Reaching the engine from outside a block (06 §6.1). */
export type EngineApi = {
  /** Starts every stack that matches this trigger, by full name, at the horizon or at the run time `at`. */
  trigger(name: string, data: PlainValue, options?: { at?: number }): void;
  /** Holds the whole run until `ready` settles, like an instrument loading mid-run, then every thread carries on in step (07 §10.2). */
  holdRunUntil(ready: Promise<unknown>): Promise<void>;
};

/** The object a plugin gets in `start` and its run hooks: its only way to reach the base. Made for that one plugin (03 §4.4). */
export type PluginApi = {
  services: ServicesApi;
  messages: MessagesApi;
  settings: SettingsApi;
  text: TextApi;
  program: ProgramApi;
  engine: EngineApi;
  time: TimeApi;
  /** Says one of this plugin's text keys out loud through the app's one screen-reader announcer. Assertive is for errors (09 §13.1). */
  announce(key: string, loudness?: 'polite' | 'assertive'): void;
};
