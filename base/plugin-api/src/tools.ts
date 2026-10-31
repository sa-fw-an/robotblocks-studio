import type { ComponentType } from 'react';
import type { PluginApi } from './api';
import type { PlainValue } from './plain-value';
import type { BlockId } from './project';

/** How a tool window shows: floating over the window, docked in the side panels, or a full-screen sheet on a phone (09 §6.1). */
export type ToolWindowMode = 'floating' | 'docked' | 'sheet';

/** What a tool's view may do with its own window (09 §6.2). */
export type ToolWindow = {
  // The tool block whose click opened this window, when a block opened it (04 §11.4).
  openedFrom: BlockId | undefined;
  mode: ToolWindowMode;
  // What this tool kept in this browser last time, like a grid size. Never kept in the project (09 §6.2).
  saved: PlainValue | undefined;
  /** Keeps a plain value for this tool in this browser. */
  save(value: PlainValue): void;
  /** Says whether the tool holds work not yet written as blocks, so closing asks first (09 §6.2). */
  setUnsavedWork(hasUnsavedWork: boolean): void;
  /** Closes this window. While the tool has unsaved work, it asks first. */
  close(): void;
};

/** What the App hands a tool's view: its plugin's own `api`, and its window. */
export type ToolProps = { api: PluginApi; toolWindow: ToolWindow };

/** A tool a plugin adds, shown in a tool window, like Phrase Maker (09 §6). */
export type ToolDefinition = {
  name: string;
  // A full text key, like `phrase-maker.title`.
  title: string;
  // The name of one of the base's tool icons. An unknown name shows the plain tool icon (03 §4.1).
  icon?: string;
  view: ComponentType<ToolProps>;
  // In CSS pixels. The window can't be made smaller than this (09 §6.2).
  minWidth: number;
  minHeight: number;
};

/** Opening tool windows, and showing a block in the editor (09 §6.2). */
export type ToolsApi = {
  /** Opens one of this plugin's tools by short name, or brings its window to the front if it is open. */
  open(name: string, options?: { openedFrom?: BlockId }): void;
  /** Scrolls the editor to a block and flashes it, without selecting or changing anything. */
  showBlock(id: BlockId): void;
};
