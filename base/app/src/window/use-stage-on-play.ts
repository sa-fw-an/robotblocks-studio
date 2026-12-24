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

// Hears each time a run gives a stage piece something to see.
function listenForStage(kernel: StageOnPlayParts['kernel'], listener: () => void): () => void {
  const stops = listPieces(kernel.registry, 'stage').flatMap(({ plugin, piece }) =>
    piece.shownOn === undefined ? [] : [kernel.apiFor(plugin).messages.on(piece.shownOn, listener)],
  );
  return () => {
    for (const stop of stops) stop();
  };
}

// A key that plays may be pressed in the blocks, which the Stage tab hides, and a hidden place loses the focus.
function moveHiddenFocusTo(area: string): void {
  if (document.activeElement?.checkVisibility({ visibilityProperty: true }) === false) {
    document.getElementById(area)?.focus();
  }
}

/** On a phone, once Play pressed on the blocks has something to show, the stage comes forward. If a block of that run
 * fails, the blocks show that block. With Slow on, the person follows the blocks, so they stay. */
export function useStageOnPlay(parts: StageOnPlayParts): void {
  const { kernel, run, toolStore, phone, isSlow } = parts;
  const { view } = phone;
  const isPhone = useLayoutSize() === 'phone';
  // Both end once the person picks a tab, so nothing ever takes them from a tab they chose.
  const isStageAwaited = useRef(false);
  const isStageFromPlay = useRef(false);

  // An open tool covers every tab on a phone, so its Play leaves the tab under it alone.
  const isFollowingPlay = () =>
    isPhone && view === 'blocks' && toolStore.read().length === 0 && !isSlow;

  function awaitStage(): void {
    isStageAwaited.current = isFollowingPlay();
  }

  function showStage(): void {
    if (!isStageAwaited.current || !isFollowingPlay()) return;
    isStageFromPlay.current = true;
    flushSync(() => {
      phone.choose('stage');
    });
    moveHiddenFocusTo('rbs-stage');
  }

  function showFailedBlock(block: BlockId): void {
    const isAwaited = isStageAwaited.current && isFollowingPlay();
    isStageAwaited.current = false;
    if (!isStageFromPlay.current && !isAwaited) return;
    toolStore.showBlock(block);
    moveHiddenFocusTo('rbs-workspace');
  }

  useEffect(() => {
    isStageAwaited.current = false;
    if (view !== 'stage') isStageFromPlay.current = false;
  }, [view]);
  // Listens again after every draw, so each call reads the newest view.
  useEffect(() => {
    const stops = [
      run.listenForPlay(awaitStage),
      run.listenForFailedBlocks(showFailedBlock),
      listenForStage(kernel, showStage),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  });
}
