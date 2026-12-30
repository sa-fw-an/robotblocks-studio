import type { ComponentType } from 'react';
import type { PluginApi } from './api';
import type { EditStep } from './edit-steps';
import type { PlainValue } from './plain-value';
import type { BlockId, Project } from './project';

/** How a tool window shows: floating over the window, docked in the side panels, or a full-screen sheet on a phone. */
export type ToolWindowMode = 'floating' | 'docked' | 'sheet';

/** What a tool's view may do with its own window. */
export type ToolWindow = {
  // The tool block whose click opened this window, when a block opened it.
  openedFrom: BlockId | undefined;
  // What this tool kept in this browser last time, like a grid size. Never kept in the project.
  saved: PlainValue | undefined;
  /** Keeps a plain value for this tool in this browser. */
  save(value: PlainValue): void;
  // What this tool kept in the project with `saveWork`, for the tool block that opened it.
  savedWork: PlainValue | undefined;
  /** Keeps a plain value for this tool in the project, for the tool block that opened it. Each call is one edit step. Given an edit step, like one that makes blocks, both happen in that one step, so one undo takes both back. */
  saveWork(value: PlainValue, step?: EditStep): void;
  /** Says whether the tool holds work not yet written as blocks, so closing it or leaving the page asks first. */
  setUnsavedWork(hasUnsavedWork: boolean): void;
  /** Closes this window. While the tool has unsaved work, it asks first. */
  close(): void;
};

/** What the App hands a tool's view: its plugin's own `api`, and its window. */
export type ToolProps = { api: PluginApi; toolWindow: ToolWindow };

/** A tool a plugin adds, shown in a tool window, like Phrase maker. */
export type ToolDefinition = {
  name: string;
  // A full text key, like `phrase-maker.title`.
  title: string;
  // The name of one of the base's tool icons. An unknown name shows the plain tool icon.
  icon?: string;
  view: ComponentType<ToolProps>;
  // In CSS pixels. The window can't be made smaller than this. It opens taller when the tool's content needs it.
  minWidth: number;
  minHeight: number;
  // A full text key: the one line shown under the title and in the tools list.
  description?: string;
  // The full name of a tool group, like `tools.make`. A tool with none shows after every group.
  group?: string;
  // A colour name for the tool's tile, like `tools.make`.
  color?: string;
  // True when the tool first opens docked in the side panel instead of floating.
  opensDocked?: boolean;
};

/** A heading the tools list sorts tools under, like Make or Listen. Lists show groups in the order they are added. */
export type ToolGroupDefinition = {
  name: string;
  // A full text key, like `tools.groups.make`.
  title: string;
};

/** Opening tool windows, showing a block in the editor, and pressing Play. */
export type ToolsApi = {
  /** Opens one of this plugin's tools by short name, or brings its window to the front if it is open. */
  open(name: string, options?: { openedFrom?: BlockId }): void;
  /** Scrolls the editor to a block and flashes it, without selecting or changing anything. */
  showBlock(id: BlockId): void;
  /** Opens the side panel at a palette by its full name, like `logic.flow`, as choosing it in the rail does. */
  showPalette(fullName: string): void;
  /** Opens Settings, as the gear does. */
  openSettings(): void;
  /** Starts a run exactly as the Play button does. Gives false, and plays nothing, when no stack starts on Play. */
  play(): Promise<boolean>;
  /** Plays a project the plugin made, like blocks read from code, without saving it: its edit steps go to a throwaway copy. Gives false, and plays nothing, when no stack starts on Play. */
  playProject(project: Project, options?: PlayProjectOptions): Promise<boolean>;
  /** Stops the run, as the Stop button does. */
  stop(): void;
  /** Runs one block and pauses, as the Step button does. */
  step(): Promise<void>;
  /** Carries on a paused run. */
  resume(): void;
  /** Whether there is an edit step to take back, so a tool's own Undo can turn off. */
  canUndo(): boolean;
  /** Takes back the last edit step, as the Undo button does. Gives false when there is nothing to undo. */
  undo(): boolean;
};

/** How `playProject` plays: the run pauses each time it reaches one of the `pauseAt` blocks, and `run.paused` names that block. */
export type PlayProjectOptions = { pauseAt?: readonly BlockId[] };
