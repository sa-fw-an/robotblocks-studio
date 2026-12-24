import { findFreeSpace } from './free-space';
import type { OpenProblem } from './open-report';
import { isAsset, isBlock, isFields, isPlace, isPluginEntry } from './project-shape';
import type { Fields } from './project-shape';

// An empty title is shown as "Untitled" by the App. An empty id gets a new one when stored.
const TEXT_FIELDS = ['id', 'title', 'created', 'modified', 'app'];

function repairTextFields(data: Fields): OpenProblem[] {
  return TEXT_FIELDS.flatMap((field): OpenProblem[] => {
    if (typeof data[field] === 'string') return [];
    data[field] = '';
    return [{ kind: 'badField', field }];
  });
}

function repairList(
  data: Fields,
  field: string,
  isItem: (item: unknown) => boolean,
): OpenProblem[] {
  const items: unknown = data[field];
  if (!Array.isArray(items)) {
    data[field] = [];
    return [{ kind: 'badField', field }];
  }
  const goodItems = items.filter(isItem);
  if (goodItems.length === items.length) return [];
  data[field] = goodItems;
  return [{ kind: 'badField', field }];
}

function repairSettings(data: Fields): OpenProblem[] {
  const settings = data.settings;
  if (!isFields(settings)) {
    data.settings = {};
    return [{ kind: 'badField', field: 'settings' }];
  }
  const goodEntries = Object.entries(settings).filter(([, owned]) => isFields(owned));
  data.settings = Object.fromEntries(goodEntries);
  const isAllGood = goodEntries.length === Object.keys(settings).length;
  return isAllGood ? [] : [{ kind: 'badField', field: 'settings' }];
}

function repairPluginData(data: Fields): OpenProblem[] {
  if (isFields(data.pluginData)) return [];
  data.pluginData = {};
  return [{ kind: 'badField', field: 'pluginData' }];
}

function repairBlocks(data: Fields): OpenProblem[] {
  const blocks = data.blocks;
  if (!isFields(blocks)) {
    data.blocks = {};
    return [{ kind: 'badField', field: 'blocks' }];
  }
  const badIds = Object.keys(blocks).filter((id) => !isBlock(blocks[id]));
  data.blocks = Object.fromEntries(Object.entries(blocks).filter(([, block]) => isBlock(block)));
  return badIds.map((id): OpenProblem => ({ kind: 'badBlock', block: id }));
}

function placeStacksWithoutPosition(stacks: unknown[]): OpenProblem[] {
  const placed = stacks.filter(isFields);
  const problems: OpenProblem[] = [];
  let placedYs = placed.flatMap((stack) => (isPlace(stack.y) ? [stack.y] : []));
  for (const stack of placed) {
    if (isPlace(stack.x) && isPlace(stack.y)) continue;
    const place = findFreeSpace(placedYs);
    Object.assign(stack, place);
    // Each placed stack is the lowest, so the next needs only its place.
    placedYs = [place.y];
    if (typeof stack.top === 'string') {
      problems.push({ kind: 'stackWithoutPosition', block: stack.top });
    }
  }
  return problems;
}

function hasStackTop(value: unknown): boolean {
  return isFields(value) && typeof value.top === 'string';
}

function repairStacks(data: Fields): OpenProblem[] {
  const problems = repairList(data, 'stacks', hasStackTop);
  const stacks: unknown = data.stacks;
  return Array.isArray(stacks) ? [...problems, ...placeStacksWithoutPosition(stacks)] : problems;
}

// Gives every top-level field a usable value, so only unreadable files are refused.
export function repairFields(data: Fields): OpenProblem[] {
  return [
    ...repairTextFields(data),
    ...repairList(data, 'plugins', isPluginEntry),
    ...repairSettings(data),
    ...repairPluginData(data),
    ...repairList(data, 'assets', isAsset),
    ...repairBlocks(data),
    ...repairStacks(data),
  ];
}
