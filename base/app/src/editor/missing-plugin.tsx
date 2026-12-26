import { useEffect } from 'react';
import { pluginOfName } from '@rbs/plugin-api';
import type { BlockId } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import type { Failure } from './run-feedback';

/** A plugin the app has but that is off: its title, and the switch that turns it on. */
export type OffPlugin = { title: string; turnOn: () => void };

// The plugin a failed block waits for: the one it says it uses, or its own when the block is grey.
function neededPlugin(failure: Failure): string {
  const { plugin } = failure.params;
  return typeof plugin === 'string' ? plugin : pluginOfName(failure.blockName);
}

/** True when a block failed because a plugin isn't there: its own, or one it uses. */
export function isPluginFailure(failure: Failure): boolean {
  return failure.code === 'missingPlugin' || failure.code === 'needsPlugin';
}

/** Which plugin to turn on for a block that lacks one, or that this app doesn't have the block. */
export function pluginFailureWords(
  editor: Pick<BlockEditor, 'findText' | 'findOffPlugin'>,
  failure: Failure,
): string {
  const name = neededPlugin(failure);
  const plugin = editor.findOffPlugin(name);
  if (plugin === undefined && failure.code === 'missingPlugin') {
    return editor.findText('editor.errors.missingPlugin');
  }
  return fillWords(editor.findText('editor.errors.needsPlugin'), { plugin: plugin?.title ?? name });
}

/** The plugin failure a block shows, or the one a grey block would have at Play. */
export function findPluginFailure(editor: BlockEditor, block: BlockId): Failure | undefined {
  const failure = editor.feedback.store.getState().failures[block];
  if (failure !== undefined && isPluginFailure(failure)) return failure;
  const blockName = editor.source.read().blocks[block]?.name;
  if (blockName === undefined || editor.findLook(blockName) !== undefined) return undefined;
  return { blockName, code: 'missingPlugin', params: {} };
}

/** Takes the red error off a block once its plugin is on. The editor is made again when the plugins change. */
export function useClearFoundPlugins(editor: BlockEditor): void {
  useEffect(() => {
    const { store } = editor.feedback;
    const failures = Object.entries(store.getState().failures);
    const left = failures.filter(([, failure]) => {
      if (failure.code === 'needsPlugin') {
        return editor.findOffPlugin(neededPlugin(failure)) !== undefined;
      }
      return failure.code !== 'missingPlugin' || editor.findLook(failure.blockName) === undefined;
    });
    if (left.length < failures.length) store.setState({ failures: Object.fromEntries(left) });
  }, [editor]);
}

type TurnOnButtonProps = {
  editor: BlockEditor;
  block: BlockId;
  tabIndex?: number;
  onTurnedOn?: () => void;
};

/** Turns on the plugin a block lacks. Draws nothing for a block that lacks none, or that this app doesn't have. */
export function TurnOnButton(props: TurnOnButtonProps) {
  const { editor, block } = props;
  const failure = findPluginFailure(editor, block);
  const plugin = failure && editor.findOffPlugin(neededPlugin(failure));
  if (plugin === undefined) return null;
  return (
    <button
      type="button"
      className="rbs-turn-on"
      tabIndex={props.tabIndex}
      // A press on the button is not a press on the block, which would run or drag it.
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      onClick={() => {
        plugin.turnOn();
        props.onTurnedOn?.();
        // The button goes away, so the focus goes back to its block.
        editor.elements.workspace?.querySelector<HTMLElement>(`[data-block="${block}"]`)?.focus();
      }}
    >
      {editor.findText('plugins.turnOn')}
    </button>
  );
}
