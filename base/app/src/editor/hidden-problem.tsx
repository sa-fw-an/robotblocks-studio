import { useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import type { BlockId, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { shortNameOf } from '../full-name';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { findCameraShowing, isBlockInView } from './block-in-view';
import { glideCamera } from './camera-glide';
import { makeExpandStep } from './collapse-steps';
import { listHiddenProblems } from './hidden-blocks';
import type { HiddenProblem } from './hidden-blocks';
import { failureSentence } from './run-feedback';
import type { Failure } from './run-feedback';

/** Each collapsed block that hides a failed block, with that failure's words, for its red badge. */
export function useHiddenFailures(
  editor: BlockEditor,
  project: Project,
  failed: Record<BlockId, Failure>,
): Record<BlockId, string> {
  return useMemo(() => {
    const badges: Record<BlockId, string> = {};
    if (Object.keys(failed).length === 0) return badges;
    for (const problem of listHiddenProblems(project, Object.keys(failed))) {
      const failure = failed[problem.block];
      const outermost = problem.hiding[0];
      if (failure === undefined || outermost === undefined) continue;
      badges[outermost] ??= failureSentence(editor.findText, editor.findLook, failure);
    }
    return badges;
  }, [editor, project, failed]);
}

// The first failed block that can't be seen: inside a collapsed block, or outside the view.
function findUnseenProblem(
  editor: BlockEditor,
  project: Project,
  failed: readonly BlockId[],
): HiddenProblem | undefined {
  // This runs after every pan and zoom, so with nothing failed it skips the walk and the layout.
  if (failed.length === 0) return undefined;
  const hidden = listHiddenProblems(project, failed);
  const layouts = editor.layoutsFor(project);
  for (const block of failed) {
    const problem = hidden.find((candidate) => candidate.block === block);
    if (problem !== undefined) return problem;
    if (!isBlockInView(editor, layouts, block)) return { block, hiding: [] };
  }
  return undefined;
}

// Expands what hides the block, as one edit step, glides the view to it if it is off screen, then focuses it.
function showProblem(editor: BlockEditor, problem: HiddenProblem): void {
  const { block, hiding } = problem;
  if (hiding.length > 0) editor.source.apply(makeExpandStep(hiding, [block]));
  // Page focus goes into the blocks first, so the roving focus follows to the block once it is drawn.
  const focusBlock = () => {
    editor.elements.workspace?.focus();
    editor.view.setState({ focus: { block } });
  };
  const layouts = editor.layoutsFor(editor.source.read());
  const target = isBlockInView(editor, layouts, block)
    ? undefined
    : findCameraShowing(editor, layouts, block);
  if (target === undefined) focusBlock();
  else glideCamera(editor, target, focusBlock);
}

type NoticeProps = {
  editor: BlockEditor;
  // On a phone the notice sits in the Panels tab, so Show me first switches to the Blocks tab.
  showBlocks: () => void;
};

/** "Problem in play — Show me" in the status bar while a failed block can't be seen: a collapsed block hides it,
 * or it is outside the view. Show me expands it and brings it into view, and puts focus on it. */
export function HiddenProblemNotice({ editor, showBlocks }: NoticeProps): ReactNode {
  const project = useSyncExternalStore(
    (listener) => editor.source.subscribe(listener),
    () => editor.source.read(),
  );
  const failed = useStore(editor.feedback.store, (state) => state.failures);
  // Read so the notice is worked out again after every pan and zoom.
  useStore(editor.workspace, (state) => state.camera);
  const problem = findUnseenProblem(editor, project, Object.keys(failed));
  if (problem === undefined) return null;
  const blockName = project.blocks[problem.block]?.name ?? '';
  const label = editor.findLook(blockName)?.text.label ?? shortNameOf(blockName);
  return (
    <span className="rbs-hidden-problem">
      {fillWords(editor.findText('editor.hiddenProblem'), { block: label })}{' '}
      <button
        type="button"
        onClick={() => {
          // The Blocks tab must show before page focus can move into it.
          flushSync(showBlocks);
          showProblem(editor, problem);
        }}
      >
        {editor.findText('editor.showMe')}
      </button>
    </span>
  );
}
