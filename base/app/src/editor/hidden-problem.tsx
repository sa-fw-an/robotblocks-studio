import { useMemo } from 'react';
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
import { showBlocks } from './hide-blocks';
import type { HiddenProblem } from './hidden-blocks';
import { failureSentence, failureWords } from './run-feedback';
import type { Failure } from './run-feedback';
import { useProject } from '../window/use-project';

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
      if (!Object.hasOwn(badges, outermost)) badges[outermost] = failureSentence(editor, failure);
    }
    return badges;
  }, [editor, project, failed]);
}

// The bubble's most room beside its block, and what its edges add to its words, as in editor.css.
const BUBBLE_MOST_WIDTH = 264;
const BUBBLE_EDGES = 24;
const BUBBLE_FONT_SIZE = 13;

// How far a failed block's bubble reaches past the block, in the workspace's px.
function bubbleWidth(editor: BlockEditor, block: BlockId): number {
  const failure = editor.feedback.store.getState().failures[block];
  if (failure === undefined) return 0;
  const words = editor.measureText(failureWords(editor, failure), BUBBLE_FONT_SIZE);
  return Math.min(words + BUBBLE_EDGES, BUBBLE_MOST_WIDTH);
}

// The first failed block that can't be seen: inside a collapsed block, outside the view, or with every block hidden.
function findUnseenProblem(
  editor: BlockEditor,
  project: Project,
  failed: readonly BlockId[],
): HiddenProblem | undefined {
  // This runs after every pan and zoom, so with nothing failed it skips the walk and the layout.
  if (failed.length === 0) return undefined;
  const hidden = listHiddenProblems(project, failed);
  const layouts = editor.layoutsFor(project);
  const { isHidingBlocks } = editor.workspace.getState();
  for (const block of failed) {
    const problem = hidden.find((candidate) => candidate.block === block);
    if (problem !== undefined) return problem;
    if (isHidingBlocks || !isBlockInView(editor, layouts, block, bubbleWidth(editor, block)))
      return { block, hiding: [] };
  }
  return undefined;
}

// Expands what hides the block, as one edit step, glides the view to it if it is off screen, then focuses it.
function showProblem(editor: BlockEditor, problem: HiddenProblem): void {
  const { block, hiding } = problem;
  showBlocks(editor);
  if (hiding.length > 0) editor.source.apply(makeExpandStep(hiding, [block]));
  // Page focus goes into the blocks first, so the roving focus follows to the block once it is drawn.
  const focusBlock = () => {
    editor.elements.workspace?.focus();
    editor.view.setState({ focus: { block } });
  };
  const layouts = editor.layoutsFor(editor.source.read());
  const beside = bubbleWidth(editor, block);
  const target = isBlockInView(editor, layouts, block, beside)
    ? undefined
    : findCameraShowing(editor, layouts, block, beside);
  if (target === undefined) focusBlock();
  else glideCamera(editor, target, focusBlock);
}

type NoticeProps = {
  editor: BlockEditor;
  // On a phone the notice sits in the Tools tab, so Show me first switches to the Blocks tab.
  showBlocks: () => void;
};

/** "Problem in play — Show me" in the status bar while a failed block can't be seen: a collapsed block hides it,
 * it or the words of its error are outside the view, or Hide blocks is on. Show me expands it and brings it into view, and puts focus on it. */
export function HiddenProblemNotice({ editor, showBlocks: showBlocksTab }: NoticeProps): ReactNode {
  const project = useProject(editor.source);
  const failed = useStore(editor.feedback.store, (state) => state.failures);
  // Read so the notice is worked out again after every pan and zoom, and when the blocks hide or show.
  useStore(editor.workspace, (state) => state.camera);
  useStore(editor.workspace, (state) => state.isHidingBlocks);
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
          flushSync(showBlocksTab);
          showProblem(editor, problem);
        }}
      >
        {editor.findText('editor.showMe')}
      </button>
    </span>
  );
}
