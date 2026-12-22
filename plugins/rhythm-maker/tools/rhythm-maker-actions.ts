import type { ToolAction, ToolActionsProps } from '@rbs/plugin-api';
import type { Ruler } from '../rulers';
import type { Mode } from './mode-bar';
import type { Words } from './ruler-row';
import type { useRhythmMaker } from './use-rhythm-maker';

type Maker = ReturnType<typeof useRhythmMaker>;

function action(words: Words, name: string, act: () => void, more: Partial<ToolAction> = {}) {
  return { name, label: words(name), act, ...more };
}

/** The action bar: Play all first, then saving and Undo; the less used saves and Clear wait in the ⋯ menu. */
export function rhythmMakerActions(words: Words, maker: Maker): ToolActionsProps {
  const { rulers, preview } = maker;
  const isPlaying = preview.isPlaying;
  return {
    main: {
      name: 'playAll',
      label: words(isPlaying ? 'stop' : 'playAll'),
      icon: isPlaying ? 'stop' : 'play',
      act: maker.playAll,
    },
    others: [
      action(words, 'saveRhythms', rulers.saveRhythms, { icon: 'blocks' }),
      action(words, 'undo', rulers.undo, { icon: 'undo', isDisabled: !rulers.canUndo }),
    ],
    more: {
      label: words('more'),
      items: [
        action(words, 'saveDrumMachine', rulers.saveDrumMachine, { icon: 'blocks' }),
        action(words, 'clear', rulers.clear, { icon: 'trash' }),
      ],
    },
  };
}

const HINTS: Record<Mode, string> = {
  split: 'splitHint',
  join: 'joinHint',
  resize: 'resizeHint',
  rest: 'restHint',
  tap: 'tapHint',
};

function countPieces(rulers: readonly Ruler[]) {
  const cells = rulers.flatMap((ruler) => ruler.cells);
  return { pieces: cells.length, rests: cells.filter((cell) => cell.isRest).length };
}

/** The status line: tapping comes first, then playing, then what a save just made, else the pieces and what a click does now. */
export function rhythmMakerStatus(words: Words, maker: Maker): string {
  const tapping = maker.tapping.tapping;
  if (tapping !== undefined) return words(tapping.countIn === undefined ? 'tapNow' : 'countIn');
  if (maker.preview.isPlaying) return words('playing');
  if (maker.rulers.madeWords !== undefined) return words(maker.rulers.madeWords);
  const hint = words(HINTS[maker.mode], { parts: maker.parts });
  return words('status', { ...countPieces(maker.rulers.rulers), hint });
}
