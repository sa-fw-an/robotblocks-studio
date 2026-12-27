import { isPlainObject, pluginOfName } from '@rbs/plugin-api';
import type { Highlight } from '@rbs/engine';
import type { Kernel } from '@rbs/kernel';
import type { BlockId, PlainObject, SentMessage, ThreadId } from '@rbs/plugin-api';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { ProjectSource } from '../project-source';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { isPluginFailure, pluginFailureWords } from './missing-plugin';

/** A failed block's error as the engine sent it. It becomes words when drawn, so it follows the language. */
export type Failure = { blockName: string; code: string; params: PlainObject };

/** What the workspace shows about the run: the block each thread runs, and failed blocks with their error. */
type RunFeedback = {
  running: ReadonlyMap<ThreadId, BlockId>;
  failures: Record<BlockId, Failure>;
  // The block that plays again and again.
  loopedBlock: BlockId | undefined;
};

/** The run feedback, kept up to date from the engine's messages and highlights. */
export type RunFeedbackSource = {
  store: StoreApi<RunFeedback>;
  /** Takes the highlights that are due and shows them. Called once per screen frame. */
  showDueHighlights(): void;
};

/** What run feedback listens to: the run messages, the engine's highlights and the project. */
export type RunFeedbackParts = {
  messages: Pick<Kernel['messages'], 'on'>;
  takeDueHighlights: () => Highlight[];
  loopedBlock: () => BlockId | undefined;
  source: Pick<ProjectSource, 'subscribe' | 'read'>;
};

// What naming a failure needs of the editor.
type FailureNaming = Pick<BlockEditor, 'findText' | 'findLook' | 'findOffPlugin'>;

/** The words for a failure: from the failing block's plugin, or from the base for the engine's own errors. */
export function failureWords(editor: FailureNaming, failure: Failure): string {
  if (isPluginFailure(failure)) return pluginFailureWords(editor, failure);
  const { findText } = editor;
  const plugin = pluginOfName(failure.blockName);
  const pluginKey = `${plugin}.errors.${failure.code}`;
  const pluginWords = findText(pluginKey);
  const words = pluginWords === pluginKey ? findText(`editor.errors.${failure.code}`) : pluginWords;
  return fillWords(words, failure.params);
}

/** A failure said as one sentence, naming the block: "Problem in play: …". */
export function failureSentence(editor: FailureNaming, failure: Failure): string {
  const block = editor.findLook(failure.blockName)?.text.label ?? failure.blockName;
  const problem = failureWords(editor, failure);
  return fillWords(editor.findText('access.failed'), { block, problem });
}

// Messages carry plain data, so the failure is read field by field.
function readFailure(
  parts: RunFeedbackParts,
  message: SentMessage,
): { block: BlockId; failure: Failure } | undefined {
  const data = message.data;
  if (!isPlainObject(data) || typeof data.block !== 'string' || typeof data.code !== 'string')
    return undefined;
  const blockName = parts.source.read().blocks[data.block]?.name ?? '';
  const params = isPlainObject(data.params) ? data.params : {};
  return { block: data.block, failure: { blockName, code: data.code, params } };
}

function applyHighlights(
  running: ReadonlyMap<ThreadId, BlockId>,
  highlights: Highlight[],
): ReadonlyMap<ThreadId, BlockId> {
  const next = new Map(running);
  for (const highlight of highlights) {
    if (highlight.block === undefined) next.delete(highlight.thread);
    else next.set(highlight.thread, highlight.block);
  }
  return next;
}

/** Listens to the run and keeps the feedback the workspace draws: glows and red error blocks. */
export function makeRunFeedback(parts: RunFeedbackParts): RunFeedbackSource {
  const store = createStore<RunFeedback>()(() => ({
    running: new Map(),
    failures: {},
    loopedBlock: undefined,
  }));
  parts.messages.on('run.blockFailed', (message) => {
    const failed = readFailure(parts, message);
    if (failed === undefined) return;
    store.setState((state) => ({
      failures: { ...state.failures, [failed.block]: failed.failure },
    }));
  });
  // An error clears on the next Play; glows clear when the run ends.
  parts.messages.on('run.started', ({ data }) => {
    // The next pass of a loop is the same run: its glows change over in time with the sound.
    if (isPlainObject(data) && data.isNextPass === true) return;
    store.setState({ running: new Map(), failures: {}, loopedBlock: parts.loopedBlock() });
  });
  for (const ended of ['run.stopped', 'run.finished']) {
    parts.messages.on(ended, () => {
      store.setState({ running: new Map(), loopedBlock: undefined });
    });
  }
  // An error also clears when its block is edited or deleted, or another project opens.
  parts.source.subscribe((update) => {
    if (update.kind === 'opened') store.setState({ failures: {} });
    if (update.kind !== 'changed') return;
    const edited = new Set([...update.change.changed, ...update.change.removed]);
    const failures = Object.entries(store.getState().failures).filter(
      ([block]) => !edited.has(block),
    );
    store.setState({ failures: Object.fromEntries(failures) });
  });
  return {
    store,
    showDueHighlights() {
      const highlights = parts.takeDueHighlights();
      if (highlights.length === 0) return;
      store.setState((state) => ({ running: applyHighlights(state.running, highlights) }));
    },
  };
}
