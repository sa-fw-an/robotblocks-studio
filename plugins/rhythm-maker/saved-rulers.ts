import { fractionToText, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { BlockId, PlainValue } from '@rbs/plugin-api';
import type { Ruler, RulerCell } from './rulers';

/** The rulers as the tool window keeps them for its tool block until it opens again. */
export function rulersToSave(rulers: readonly Ruler[]): PlainValue {
  return {
    rulers: rulers.map((ruler) => ({
      sound: ruler.sound,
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
  if (!isPlainObject(saved) || typeof saved.sound !== 'string') return undefined;
  if (!Array.isArray(saved.cells) || saved.cells.length === 0) return undefined;
  const cells = saved.cells.map(readCell).filter((cell) => cell !== undefined);
  return cells.length === saved.cells.length ? { sound: saved.sound, cells } : undefined;
}

function hasSameSounds(rulers: readonly Ruler[], setup: readonly Ruler[]): boolean {
  return (
    rulers.length === setup.length &&
    rulers.every((ruler, index) => ruler.sound === setup[index]?.sound)
  );
}

/** The kept rulers, when the tool block's sounds haven't changed since; else the setup. */
export function restoreRulers(saved: PlainValue | undefined, setup: Ruler[]): Ruler[] {
  if (!isPlainObject(saved) || !Array.isArray(saved.rulers)) return setup;
  const rulers = saved.rulers.map(readRuler).filter((ruler) => ruler !== undefined);
  const isWhole = rulers.length === saved.rulers.length;
  return isWhole && hasSameSounds(rulers, setup) ? rulers : setup;
}

// v0.8.9 kept one tool-wide value, `{ from, rulers }`, each ruler naming its drum by id, like `snare`.
function upgradeRuler(old: PlainValue): PlainValue {
  if (!isPlainObject(old) || typeof old.drum !== 'string') return old;
  return { sound: `drums.${old.drum}`, cells: old.cells ?? [] };
}

/** Upgrade step: the rulers v0.8.9 kept for this tool block, in today's form, or undefined when it kept none for it. */
export function upgradeOldRulers(
  old: PlainValue | undefined,
  openedFrom: BlockId | undefined,
): PlainValue | undefined {
  if (!isPlainObject(old) || old.from !== (openedFrom ?? '')) return undefined;
  if (!Array.isArray(old.rulers)) return undefined;
  return { rulers: old.rulers.map(upgradeRuler) };
}
