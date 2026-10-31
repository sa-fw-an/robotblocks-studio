import type { BlockId } from '@rbs/plugin-api';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';

/** One slot on one block in the workspace, like the `times` slot of a `repeat`. */
export type SlotPlace = { block: BlockId; slot: string };

/** The view state that drawing and keyboard share. Memory only, never in the project, never undone (08 §3). */
export type EditorView = {
  // The one block, or slot on it, with keyboard focus in the workspace (08 §13.3).
  focus: { block: BlockId; slot?: string } | undefined;
  selection: BlockId[];
  openPicker: SlotPlace | undefined;
  // A block a tool asked to show glows for a moment, like a running block (09 §6.2).
  flashing: BlockId | undefined;
};

/** Where the editor view lives. Read and change it with `getState`, `setState` and `useStore`. */
export type EditorViewStore = StoreApi<EditorView>;

/** Makes the editor view for one open workspace: nothing focused, selected or open. */
export function makeEditorView(): EditorViewStore {
  return createStore<EditorView>()(() => ({
    focus: undefined,
    selection: [],
    openPicker: undefined,
    flashing: undefined,
  }));
}
