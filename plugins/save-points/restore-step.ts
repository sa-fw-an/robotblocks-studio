import type { BlockId, Change, EditStep, PlainValue, Project } from '@rbs/plugin-api';

// Two equal values with their keys in another order count as different: the change is then only needless, never wrong.
function isSame(first: PlainValue | undefined, second: PlainValue | undefined): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

// The stacks both projects have, left alone. In another order none is, so each place in the list still holds.
function sameStacks(current: Project, saved: Project): Set<BlockId> {
  const kept = (from: Project, other: Project) => {
    const others = new Map(other.stacks.map((stack) => [stack.top, stack]));
    return from.stacks
      .filter((stack) => isSame(stack, others.get(stack.top)))
      .map((stack) => stack.top);
  };
  const tops = kept(current, saved);
  return new Set(isSame(tops, kept(saved, current)) ? tops : []);
}

// The changes that take out what the saved project doesn't have the same. Stacks go last first, so each index still holds.
function emptyingChanges(current: Project, saved: Project): Change[] {
  const same = sameStacks(current, saved);
  const changes: Change[] = [];
  for (const [index, stack] of [...current.stacks.entries()].toReversed()) {
    if (!same.has(stack.top)) changes.push({ kind: 'removeStack', index, stack });
  }
  for (const [id, block] of Object.entries(current.blocks)) {
    if (!isSame(block, saved.blocks[id])) changes.push({ kind: 'removeBlock', id, block });
  }
  for (const asset of current.assets) {
    if (!saved.assets.some((each) => isSame(each, asset))) {
      changes.push({ kind: 'removeAsset', asset });
    }
  }
  return changes;
}

// The changes that put in what the project now doesn't have the same: taking it out, the other way round.
function fillingChanges(current: Project, saved: Project): Change[] {
  return emptyingChanges(saved, current)
    .toReversed()
    .flatMap((change): Change[] => {
      if (change.kind === 'removeStack') return [{ ...change, kind: 'addStack' }];
      if (change.kind === 'removeBlock') return [{ ...change, kind: 'addBlock' }];
      if (change.kind === 'removeAsset') return [{ ...change, kind: 'addAsset' }];
      return [];
    });
}

function pluginDataChanges(current: Project, saved: Project): Change[] {
  const changes: Change[] = [];
  const plugins = new Set([...Object.keys(current.pluginData), ...Object.keys(saved.pluginData)]);
  for (const plugin of plugins) {
    const [before, after] = [current.pluginData[plugin], saved.pluginData[plugin]];
    if (!isSame(before, after)) changes.push({ kind: 'setPluginData', plugin, before, after });
  }
  return changes;
}

function settingChanges(current: Project, saved: Project): Change[] {
  const changes: Change[] = [];
  const plugins = new Set([...Object.keys(current.settings), ...Object.keys(saved.settings)]);
  for (const plugin of plugins) {
    const [before, after] = [current.settings[plugin] ?? {}, saved.settings[plugin] ?? {}];
    for (const setting of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (isSame(before[setting], after[setting])) continue;
      changes.push({
        kind: 'setSetting',
        plugin,
        setting,
        before: before[setting],
        after: after[setting],
      });
    }
  }
  return changes;
}

/** One edit step that turns the project now into the saved one, so a single Undo brings the project now back. What is the
 * same in both is left alone, so in a shared project that Undo still fits after others changed something else. */
export function restoreStep(current: Project, saved: Project): EditStep {
  return {
    label: 'save-points.restoreStep',
    source: 'user',
    changes: [
      ...emptyingChanges(current, saved),
      ...pluginDataChanges(current, saved),
      ...settingChanges(current, saved),
      ...fillingChanges(current, saved),
    ],
    focus: [],
  };
}
