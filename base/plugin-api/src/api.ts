import type { AssetsApi } from './assets';
import type { EditStep } from './edit-steps';
import type { FilesApi } from './files';
import type { HeadlessRender, RenderOptions } from './headless-render';
import type { MessagesApi } from './messages';
import type { NotifyOptions } from './notifications';
import type { PlainValue } from './plain-value';
import type { BlockId, Project } from './project';
import type { ServicesApi } from './services';
import type { SettingsApi } from './settings';
import type { SlotTypeName } from './slots';
import type { RunState, ThreadStatus } from './thread';
import type { TextApi } from './text';
import type { TimeApi } from './time';
import type { ToolsApi } from './tools';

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
  /** Starts every stack that matches this trigger, by full name, at the horizon or at the run time `at`, as the stack `home` if given. */
  trigger(name: string, data: PlainValue, options?: { at?: number; home?: BlockId }): void;
  /** Holds the whole run until `ready` settles, like a picture loading mid-run, then every thread carries on in step (07 §10.2). */
  holdRunUntil(ready: Promise<unknown>): Promise<void>;
  /** Runs a project with no screen and no waiting, and gives back what it booked and sent. Its edit steps go to a throwaway copy (06 §15, §16). */
  renderHeadless(project: Project, options?: RenderOptions): Promise<HeadlessRender>;
  /** True while a headless render runs blocks: a booking service then records each booking instead of playing or drawing it (07 §13.2). */
  isRendering(): boolean;
  /** Whether the program is running, paused or stopped now. */
  status(): RunState;
  /** Every thread running now, with the fields plugins list in `showInStatus`, for the Status tool (11 §6.1). */
  listThreads(): ThreadStatus[];
  /** Records a booking in the headless render that is running, by a full name this plugin owns, like `stage.drawing`. Throws outside one. */
  record(name: string, runTime: number, data: PlainValue): void;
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
  tools: ToolsApi;
  assets: AssetsApi;
  files: FilesApi;
  /** Says one of this plugin's text keys out loud through the app's one screen-reader announcer. Assertive is for errors (09 §13.1). */
  announce(key: string, loudness?: 'polite' | 'assertive'): void;
  /** Shows one of this plugin's text keys as a notification, which screen readers hear too (09 §10). */
  notify(key: string, options?: NotifyOptions): void;
};
