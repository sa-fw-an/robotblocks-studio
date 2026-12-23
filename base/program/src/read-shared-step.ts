import type { Change, EditStep } from '@rbs/plugin-api';
import {
  isAsset,
  isBlock,
  isFields,
  isListOf,
  isNumber,
  isOptional,
  isStack,
  isText,
} from './project-shape';
import type { Fields } from './project-shape';

const isPosition = (value: unknown): boolean =>
  isFields(value) && isNumber(value.x) && isNumber(value.y);
const isYesNo = (value: unknown): boolean => typeof value === 'boolean';

function isLinkPlace(value: unknown): boolean {
  if (!isFields(value)) return false;
  return value.kind === 'next' || (value.kind === 'mouth' && isText(value.mouth));
}

// Slot values and plugin data are any plain data: applying the change checks a slot's value.
const CHANGE_CHECKS: Record<Change['kind'], (change: Fields) => boolean> = {
  addBlock: (change) => isText(change.id) && isBlock(change.block),
  removeBlock: (change) => isText(change.id) && isBlock(change.block),
  setLink: (change) =>
    isText(change.parent) &&
    isLinkPlace(change.place) &&
    isOptional(change.before, isText) &&
    isOptional(change.after, isText),
  setSlot: (change) => isText(change.id) && isText(change.slot),
  setCollapsed: (change) => isText(change.id) && isYesNo(change.before) && isYesNo(change.after),
  addStack: (change) => Number.isInteger(change.index) && isStack(change.stack),
  removeStack: (change) => Number.isInteger(change.index) && isStack(change.stack),
  moveStack: (change) =>
    isText(change.top) && isPosition(change.before) && isPosition(change.after),
  setPluginData: (change) => isText(change.plugin),
  setSetting: (change) => isText(change.plugin) && isText(change.setting),
  addAsset: (change) => isAsset(change.asset),
  removeAsset: (change) => isAsset(change.asset),
};

function isChange(value: unknown): boolean {
  if (!isFields(value) || typeof value.kind !== 'string') return false;
  if (!Object.hasOwn(CHANGE_CHECKS, value.kind)) return false;
  return CHANGE_CHECKS[value.kind as Change['kind']](value);
}

/** Checks an edit step that came from another person's app. Throws when it isn't one. */
export function readSharedStep(value: unknown): EditStep {
  const isStep =
    isFields(value) &&
    isText(value.label) &&
    isText(value.source) &&
    isListOf(value.changes, isChange) &&
    isListOf(value.focus, isText);
  if (!isStep) throw new Error('A shared edit step has the wrong shape');
  // Every field was just checked.
  return value as EditStep;
}
