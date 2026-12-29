import type { ActionsApi } from './actions';
import type { AssetsApi } from './assets';
import type { BlockDefinition } from './blocks';
import type { EditStep } from './edit-steps';
import type { FilesApi } from './files';
import type { HeadlessRender, RenderOptions } from './headless-render';
import type { MessagesApi } from './messages';
import type { NotifyOptions } from './notifications';
import type { PaletteDefinition } from './palettes';
import type { PlainValue } from './plain-value';
import type { BlockId, Project } from './project';
import type { ServerApi } from './server';
import type { ServicesApi } from './services';
import type { SettingsApi } from './settings';
import type { SharingApi } from './sharing';
import type { SlotTypeName } from './slots';
import type { RunState, ThreadStatus } from './thread';
import type { TextApi } from './text';
import type { TimeApi } from './time';
import type { ToolsApi } from './tools';

/** Reading the project and changing it with edit steps. */
export type ProgramApi = {
  /** The project as it is now. Read it only: change it with `apply`. */
  read(): Project;
  /** Checks an edit step and applies all of it, or throws and changes nothing. */
  apply(step: EditStep): void;
  /** Every value typed into a slot of this type, each once, so `prepare` can load what a project names. */
  findSlotValues(slotType: SlotTypeName): PlainValue[];
};

/** Reading the blocks of every plugin that is on, for a tool that works on every block. It skips `needs` on purpose: it only reads. */
export type BlocksApi = {
  /** Every block of every plugin that is on, in load order: its full name, like `logic.repeat`, and its definition. Read them only. */
  list(): readonly { name: string; definition: Readonly<BlockDefinition> }[];
};

/** Reading the palettes of every plugin that is on, the same way. */
type PalettesApi = {
  /** Every palette of every plugin that is on, in load order: its full name, like `logic.flow`, and its definition. Read them only. */
  list(): readonly { name: string; definition: Readonly<PaletteDefinition> }[];
};

/** Reaching the engine from outside a block. */
export type EngineApi = {
  /** Starts every stack that matches this trigger, by full name, at the horizon or at the run time `at`, as the stack `home` if given. */
  trigger(name: string, data: PlainValue, options?: { at?: number; home?: BlockId }): void;
  /** Holds the whole run until `ready` settles, like a picture loading mid-run, then every thread carries on in step. */
  holdRunUntil(ready: Promise<unknown>): Promise<void>;
  /** Runs a project with no screen and no waiting, and gives back what it booked and sent. Its edit steps go to a throwaway copy. */
  renderHeadless(project: Project, options?: RenderOptions): Promise<HeadlessRender>;
  /** True while a headless render runs blocks: a booking service then records each booking instead of playing or drawing it. */
  isRendering(): boolean;
  /** Whether the program is running, paused or stopped now. */
  status(): RunState;
  /** Every thread running now, with the fields plugins list in `showInStatus`, for the Status tool. */
  listThreads(): ThreadStatus[];
  /** Records a booking in the headless render that is running, by a full name this plugin owns, like `stage.drawing`. Throws outside one. */
  record(name: string, runTime: number, data: PlainValue): void;
};

/** The object a plugin gets in `start` and its run hooks: its only way to reach the base. Made for that one plugin. */
export type PluginApi = {
  services: ServicesApi;
  messages: MessagesApi;
  settings: SettingsApi;
  text: TextApi;
  program: ProgramApi;
  sharing: SharingApi;
  blocks: BlocksApi;
  palettes: PalettesApi;
  engine: EngineApi;
  time: TimeApi;
  tools: ToolsApi;
  actions: ActionsApi;
  assets: AssetsApi;
  files: FilesApi;
  server: ServerApi;
  /** Says one of this plugin's text keys out loud through the app's one screen-reader announcer. Assertive is for errors. `values` fills marks like `{name}` in the words. */
  announce(
    key: string,
    loudness?: 'polite' | 'assertive',
    values?: Readonly<Record<string, string>>,
  ): void;
  /** Shows one of this plugin's text keys as a notification, which screen readers hear too. */
  notify(key: string, options?: NotifyOptions): void;
};
