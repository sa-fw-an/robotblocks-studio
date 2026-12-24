import type { BlockId } from '@rbs/plugin-api';
import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import type { AppWindowProps } from './app-window-props';
import { useLayoutSize } from './layout-size';
import { listPieces } from './piece-order';
import type { usePhoneView } from './use-phone-view';

type StageOnPlayParts = Pick<AppWindowProps, 'kernel' | 'run' | 'toolStore'> & {
  phone: ReturnType<typeof usePhoneView>;
  isSlow: boolean;
};

// A key that plays may be pressed in the blocks, which the Stage tab hides, and a hidden place loses the focus.
function moveHiddenFocusTo(area: string): void {
  if (document.activeElement?.checkVisibility({ visibilityProperty: true }) === false) {
    document.getElementById(area)?.focus();
  }
}

/** On a phone, Play pressed on the blocks brings up the stage. If a block of that run then fails, it shows that block.
 * With Slow on, the person follows the blocks, so they stay. */
export function useStageOnPlay(parts: StageOnPlayParts): void {
  const { kernel, run, toolStore, phone, isSlow } = parts;
  const { view } = phone;
  const isPhone = useLayoutSize() === 'phone';
  // False once the person picks another tab, so a failed block never takes them from a tab they chose.
  const isStageFromPlay = useRef(false);

  function showStage(): void {
    const hasStage = listPieces(kernel.registry, 'stage').length > 0;
    // An open tool covers every tab on a phone, so its Play leaves the tab under it alone.
    const isOnBlocks = view === 'blocks' && toolStore.read().length === 0;
    if (!isPhone || !hasStage || !isOnBlocks || isSlow) return;
    isStageFromPlay.current = true;
    flushSync(() => {
      phone.choose('stage');
    });
    moveHiddenFocusTo('rbs-stage');
  }

  function showFailedBlock(block: BlockId): void {
    if (!isStageFromPlay.current) return;
    toolStore.showBlock(block);
    moveHiddenFocusTo('rbs-workspace');
  }

  useEffect(() => {
    if (view !== 'stage') isStageFromPlay.current = false;
  }, [view]);
  // Listens again after every draw, so each call reads the newest view.
  useEffect(() => run.listenForPlay(showStage));
  useEffect(() => run.listenForFailedBlocks(showFailedBlock));
}
