import { useEffect, useState } from 'react';
import type { PieceButtonState } from '@rbs/plugin-api';
import type { PlacedPiece } from './piece-order';
import type { PieceParts } from './PieceView';

/** Each toolbar piece's button state by full name. */
export type PieceButtons = ReadonlyMap<string, PieceButtonState>;

const READY: PieceButtonState = { kind: 'ready' };

/** How one piece's button shows: as its `watchButton` last said, else ready. */
export function buttonStateOf(buttons: PieceButtons, fullName: string): PieceButtonState {
  return buttons.get(fullName) ?? READY;
}

/** Watches every toolbar piece that has `watchButton`, and stops when the pieces change or the toolbar goes. */
export function usePieceButtons(pieces: PlacedPiece[], kernel: PieceParts['kernel']): PieceButtons {
  const [buttons, setButtons] = useState<PieceButtons>(new Map());
  // The list is made again on every draw, so the watching starts again only when its names change.
  const names = pieces.map((placed) => placed.fullName).join(' ');
  useEffect(() => {
    const stops = pieces.flatMap(({ fullName, plugin, piece }) => {
      if (piece.watchButton === undefined) return [];
      const show = (state: PieceButtonState) => {
        setButtons((now) => new Map(now).set(fullName, state));
      };
      return [piece.watchButton(kernel.apiFor(plugin), show)];
    });
    return () => {
      for (const stop of stops) stop();
    };
  }, [names, kernel]);
  return buttons;
}
