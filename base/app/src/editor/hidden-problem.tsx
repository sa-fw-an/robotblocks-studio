import { useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { BlockId, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { makeExpandStep } from './collapse-steps';
import { listHiddenProblems } from './hidden-blocks';
import { failureSentence } from './run-feedback';
import type { Failure } from './run-feedback';

/** Each collapsed block that hides a failed block, with that failure's words, for its red badge (08 §12). */
export function useHiddenFailures(
  editor: BlockEditor,
  project: Project,
  failed: Record<BlockId, Failure>,
): Record<BlockId, string> {
  return useMemo(() => {
    const badges: Record<BlockId, string> = {};
    for (const problem of listHiddenProblems(project, Object.keys(failed))) {
      const failure = failed[problem.block];
      const outermost = problem.hiding[0];
      if (failure === undefined || outermost === undefined) continue;
      badges[outermost] ??= failureSentence(editor.findText, editor.findLook, failure);
    }
    return badges;
  }, [editor, project, failed]);
}

/** "Problem in play — Show me" in the status bar while a collapsed block hides a failed block (08 §12).
 * Show me expands every block around it, as one edit step, and puts focus on it. */
export function HiddenProblemNotice({ editor }: { editor: BlockEditor }): ReactNode {
  const project = useSyncExternalStore(
    (listener) => editor.source.subscribe(listener),
    () => editor.source.read(),
  );
  const failed = useStore(editor.feedback.store, (state) => state.failures);
  const problem = useMemo(
    () => listHiddenProblems(project, Object.keys(failed))[0],
    [project, failed],
  );
  if (problem === undefined) return null;
  const blockName = project.blocks[problem.block]?.name ?? '';
  const label = editor.findLook(blockName)?.text.label ?? blockName;
  return (
    <span className="rbs-hidden-problem">
      {fillWords(editor.findText('editor.hiddenProblem'), { block: label })}{' '}
      <button
        type="button"
        onClick={() => {
          editor.source.apply(makeExpandStep(problem.hiding, [problem.block]));
          editor.view.setState({ focus: { block: problem.block } });
        }}
      >
        {editor.findText('editor.showMe')}
      </button>
    </span>
  );
}
