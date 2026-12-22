import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AppWindowProps } from './app-window-props';
import { actionsFromWindow } from './project-actions';
import { ProjectDialog } from './ProjectDialogs';
import { useProject } from './use-project';
import './empty-hint.css';

// Where the sentence names Examples, so the name can be a button in every language's word order.
const EXAMPLES_PLACE = '{examples}';

/** One quiet line in a workspace with no blocks: drag one in, or open Examples. It makes way while a block is dragged. */
export function EmptyHint(props: AppWindowProps): ReactNode {
  const { findText, isDragging } = props;
  const isEmpty = useProject(props.project).stacks.length === 0;
  const [dialog, setDialog] = useState<'examples'>();
  const [before, after] = findText('window.emptyHint').split(EXAMPLES_PLACE);
  return (
    <>
      {isEmpty && !isDragging && (
        <p className="rbs-empty-hint">
          {before}
          <button
            type="button"
            onClick={() => {
              setDialog('examples');
            }}
          >
            {findText('window.examples.title')}
          </button>
          {after}
        </p>
      )}
      <ProjectDialog
        {...actionsFromWindow(props)}
        dialog={dialog}
        close={() => {
          setDialog(undefined);
        }}
      />
    </>
  );
}
