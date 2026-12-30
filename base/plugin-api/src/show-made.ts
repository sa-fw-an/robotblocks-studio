import type { PluginApi } from './api';
import type { EditStep } from './edit-steps';
import type { BlockId } from './project';

/** Shows the first of the blocks a tool made, as they may land out of view. */
export function showMade(api: PluginApi, made: readonly BlockId[]): void {
  const [first] = made;
  if (first !== undefined) api.tools.showBlock(first);
}

/** Applies a step that makes blocks, then shows the first of them. */
export function applyAndShow(api: PluginApi, step: EditStep): void {
  api.program.apply(step);
  showMade(api, step.focus);
}
