import type { Change, EditStep, PlainValue, Project } from '@rbs/plugin-api';

// The changes that take every stack, block and file out of the project. Stacks go last first, so each index still holds.
function emptyingChanges(project: Project): Change[] {
  const stacks = project.stacks.map((stack, index): Change => ({
    kind: 'removeStack',
    index,
    stack,
  }));
  const blocks = Object.entries(project.blocks).map(([id, block]): Change => ({
    kind: 'removeBlock',
    id,
    block,
  }));
  const assets = project.assets.map((asset): Change => ({ kind: 'removeAsset', asset }));
  return [...stacks.toReversed(), ...blocks, ...assets];
}

// The changes that put every stack, block and file of the saved project in.
function fillingChanges(project: Project): Change[] {
  const blocks = Object.entries(project.blocks).map(([id, block]): Change => ({
    kind: 'addBlock',
    id,
    block,
  }));
  const stacks = project.stacks.map((stack, index): Change => ({ kind: 'addStack', index, stack }));
  const assets = project.assets.map((asset): Change => ({ kind: 'addAsset', asset }));
  return [...blocks, ...stacks, ...assets];
}

// Two equal values with their keys in another order count as different: the change is then only needless, never wrong.
function isSame(first: PlainValue | undefined, second: PlainValue | undefined): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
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

/** One edit step that turns the project now into the saved one, so a single Undo brings the project now back. */
export function restoreStep(current: Project, saved: Project): EditStep {
  return {
    label: 'save-points.restoreStep',
    source: 'user',
    changes: [
      ...emptyingChanges(current),
      ...pluginDataChanges(current, saved),
      ...settingChanges(current, saved),
      ...fillingChanges(saved),
    ],
    focus: [],
  };
}

/** Whether the saved project has the same file format and plugin versions as the project now. Upgrade steps only run when a project opens, so an older save point can't come back. */
export function canRestore(current: Project, saved: Project): boolean {
  if (current.format !== saved.format) return false;
  return saved.plugins.every((savedPlugin) => {
    const plugin = current.plugins.find((entry) => entry.name === savedPlugin.name);
    return plugin === undefined || plugin.version === savedPlugin.version;
  });
}
