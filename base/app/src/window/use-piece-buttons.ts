import { useEffect, useState } from 'react';
import { pluginOfName } from '@rbs/plugin-api';
import type { PieceButtonState, PieceDefinition } from '@rbs/plugin-api';
import type { PlacedPiece } from './piece-order';
import type { PieceParts } from './PieceView';

/** Each button's state by full name. */
export type PieceButtons = ReadonlyMap<string, PieceButtonState>;

/** A button its plugin may watch: its full name, and the plugin's own watching if it has one. */
export type WatchedButton = { fullName: string; watch: PieceDefinition['watchButton'] };

const READY: PieceButtonState = { kind: 'ready' };

/** How one button shows: as its plugin last said, else ready. */
export function buttonStateOf(buttons: PieceButtons, fullName: string): PieceButtonState {
  return buttons.get(fullName) ?? READY;
}

/** Starts every button's watching, and stops it when the buttons change or their place goes. */
export function useWatchedButtons(
  watched: WatchedButton[],
  kernel: PieceParts['kernel'],
): PieceButtons {
  const [buttons, setButtons] = useState<PieceButtons>(new Map());
  // The list is made again on every draw, so the watching starts again only when its names change.
  const names = watched.map((button) => button.fullName).join(' ');
  useEffect(() => {
    const stops = watched.flatMap(({ fullName, watch }) => {
      if (watch === undefined) return [];
      const show = (state: PieceButtonState) => {
        setButtons((now) => new Map(now).set(fullName, state));
      };
      return [watch(kernel.apiFor(pluginOfName(fullName)), show)];
    });
    return () => {
      for (const stop of stops) stop();
    };
  }, [names, kernel]);
  return buttons;
}

/** Watches every piece in a space that has `watchButton`. */
export function usePieceButtons(pieces: PlacedPiece[], kernel: PieceParts['kernel']): PieceButtons {
  const watched = pieces.map(({ fullName, piece }) => ({ fullName, watch: piece.watchButton }));
  return useWatchedButtons(watched, kernel);
}
