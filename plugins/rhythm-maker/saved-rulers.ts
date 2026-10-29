import { fractionToText, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { BlockId, PlainValue } from '@rbs/plugin-api';
import type { Ruler, RulerCell } from './rulers';

/** The rulers as the tool window keeps them until it opens again, with the tool block they came from. */
export function rulersToSave(
  openedFrom: BlockId | undefined,
  rulers: readonly Ruler[],
): PlainValue {
  return {
    from: openedFrom ?? '',
    rulers: rulers.map((ruler) => ({
      drum: ruler.drum,
      cells: ruler.cells.map((cell) => ({
        value: fractionToText(cell.value),
        isRest: cell.isRest,
      })),
    })),
  };
}

// Kept data comes back from the user's settings, so each part is checked before it is used.
function readCell(saved: PlainValue): RulerCell | undefined {
  if (!isPlainObject(saved) || typeof saved.value !== 'string') return undefined;
  if (typeof saved.isRest !== 'boolean') return undefined;
  const value = readFraction(saved.value);
  return value !== undefined && value.top > 0 ? { value, isRest: saved.isRest } : undefined;
}

function readRuler(saved: PlainValue): Ruler | undefined {
  if (!isPlainObject(saved) || typeof saved.drum !== 'string') return undefined;
  if (!Array.isArray(saved.cells) || saved.cells.length === 0) return undefined;
  const cells = saved.cells.map(readCell).filter((cell) => cell !== undefined);
  return cells.length === saved.cells.length ? { drum: saved.drum, cells } : undefined;
}

function hasSameDrums(rulers: readonly Ruler[], setup: readonly Ruler[]): boolean {
  return (
    rulers.length === setup.length &&
    rulers.every((ruler, index) => ruler.drum === setup[index]?.drum)
  );
}

/** The kept rulers, when they came from this tool block and its drums haven't changed since; else the setup (v3 keeps them in the block). */
export function restoreRulers(
  saved: PlainValue | undefined,
  openedFrom: BlockId | undefined,
  setup: Ruler[],
): Ruler[] {
  if (!isPlainObject(saved) || saved.from !== (openedFrom ?? '')) return setup;
  if (!Array.isArray(saved.rulers)) return setup;
  const rulers = saved.rulers.map(readRuler).filter((ruler) => ruler !== undefined);
  const isWhole = rulers.length === saved.rulers.length;
  return isWhole && hasSameDrums(rulers, setup) ? rulers : setup;
}
