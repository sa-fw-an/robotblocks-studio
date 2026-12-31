import { useEffect } from 'react';
import { flushSync } from 'react-dom';
import type { BlockId } from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import type { ToolStore } from '../tools/tool-store';

type ShownBlockParts = {
  toolStore: ToolStore;
  project: ProjectSource;
  showBlock: (block: BlockId) => void;
  // Switches a phone to its Blocks tab.
  showBlocks: () => void;
};

/** Shows each block a tool asks for with `api.tools.showBlock`. A block not in the project does nothing. */
export function useShownBlocks(parts: ShownBlockParts): void {
  const { toolStore, project, showBlock, showBlocks } = parts;
  useEffect(
    () =>
      toolStore.listenForShownBlocks((block) => {
        if (!Object.hasOwn(project.read().blocks, block)) return;
        // The Blocks tab must show before the editor can measure where the block is.
        flushSync(showBlocks);
        showBlock(block);
      }),
    [toolStore, project, showBlock, showBlocks],
  );
}
