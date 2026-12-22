import type { BlockId } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { findCameraShowing, isBlockInView } from './block-in-view';
import { glideCamera } from './camera-glide';
import { showBlocks } from './hide-blocks';

// How long a shown block glows.
const FLASH_MILLISECONDS = 1000;

function flashBlock(editor: BlockEditor, block: BlockId): void {
  editor.view.setState({ flashing: block });
  setTimeout(() => {
    if (editor.view.getState().flashing === block) editor.view.setState({ flashing: undefined });
  }, FLASH_MILLISECONDS);
}

/** Glides the view to a block when it is out of view, as for a failed block, then makes it glow for a moment.
 * It selects nothing and changes nothing in the project. */
export function showBlock(editor: BlockEditor, block: BlockId): void {
  showBlocks(editor);
  const layouts = editor.layoutsFor(editor.source.read());
  const target = isBlockInView(editor, layouts, block)
    ? undefined
    : findCameraShowing(editor, layouts, block);
  if (target === undefined) flashBlock(editor, block);
  else
    glideCamera(editor, target, () => {
      flashBlock(editor, block);
    });
}
