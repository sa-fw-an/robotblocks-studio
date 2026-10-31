import { useEffect } from 'react';
import { flushSync } from 'react-dom';
import type { BlockId } from '@rbs/plugin-api';
import type { ProjectSource } from '../project-source';
import type { ToolStore } from '../tools/tool-store';

type ShownBlockParts = {
  toolStore: ToolStore;
  project: ProjectSource;
  showBlock: (block: BlockId) => void;
  // Switches a phone to its Blocks tab (09 §4).
  showBlocks: () => void;
};

/** Shows each block a tool asks for with `api.tools.showBlock`. A block not in the project does nothing (09 §6.2). */
export function useShownBlocks(parts: ShownBlockParts): void {
  const { toolStore, project, showBlock, showBlocks } = parts;
  useEffect(
    () =>
      toolStore.listenForShownBlocks((block) => {
        if (project.read().blocks[block] === undefined) return;
        // The Blocks tab must show before the editor can measure where the block is.
        flushSync(showBlocks);
        showBlock(block);
      }),
    [toolStore, project, showBlock, showBlocks],
  );
}
