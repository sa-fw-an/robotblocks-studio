import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';

/** Why a plugin is off: found while planning (03 §8.2) or while starting (03 §8.3). */
export type TurnedOff =
  | { plugin: string; reason: 'notInCatalog' }
  | { plugin: string; reason: 'missingNeed'; need: string }
  | { plugin: string; reason: 'loop'; loop: string[] }
  | { plugin: string; reason: 'wrongApi'; builtFor: number; supported: number }
  | { plugin: string; reason: 'needOff'; need: string }
  | { plugin: string; reason: 'crashed'; error: unknown };

type LoadPlan = { order: PluginInfo[]; turnedOff: TurnedOff[] };

function byName(first: PluginInfo, second: PluginInfo): number {
  return first.name < second.name ? -1 : 1;
}

function pluginsToStartFirst(info: PluginInfo): string[] {
  return [...info.needs, ...(info.optionalNeeds ?? [])];
}

function indexByName(catalog: readonly PluginInfo[]): Map<string, PluginInfo> {
  const byNames = new Map<string, PluginInfo>();
  for (const info of catalog) {
    // Two plugins with one name must fail the build, so reaching here is a bug (03 §8.2).
    if (byNames.has(info.name)) throw new Error(`Two plugins are called "${info.name}"`);
    byNames.set(info.name, info);
  }
  return byNames;
}

function addNeeds(catalog: Map<string, PluginInfo>, chosen: readonly string[]): PluginInfo[] {
  const set = new Map<string, PluginInfo>();
  const waiting = [...chosen];
  for (let name = waiting.shift(); name !== undefined; name = waiting.shift()) {
    const info = catalog.get(name);
    if (info === undefined || set.has(name)) continue;
    set.set(name, info);
    waiting.push(...info.needs);
  }
  return [...set.values()].sort(byName);
}

// Optional needs count too: they set the order, so a loop through them can't be sorted.
function findLoops(set: readonly PluginInfo[]): Map<string, string[]> {
  const infos = new Map(set.map((info) => [info.name, info]));
  const loops = new Map<string, string[]>();
  const visited = new Set<string>();

  function visit(name: string, path: string[]): void {
    const loopStart = path.indexOf(name);
    if (loopStart !== -1) {
      const members = path.slice(loopStart);
      for (const member of members) if (!loops.has(member)) loops.set(member, [...members, name]);
      return;
    }
    const info = infos.get(name);
    if (info === undefined || visited.has(name)) return;
    for (const next of pluginsToStartFirst(info)) visit(next, [...path, name]);
    visited.add(name);
  }

  for (const info of set) visit(info.name, []);
  return loops;
}

function findProblem(info: PluginInfo, catalog: Map<string, PluginInfo>): TurnedOff | undefined {
  if (info.api !== PLUGIN_API_VERSION) {
    return {
      plugin: info.name,
      reason: 'wrongApi',
      builtFor: info.api,
      supported: PLUGIN_API_VERSION,
    };
  }
  const missing = info.needs.find((need) => !catalog.has(need));
  if (missing !== undefined) return { plugin: info.name, reason: 'missingNeed', need: missing };
  return undefined;
}

function findProblems(set: readonly PluginInfo[], catalog: Map<string, PluginInfo>): TurnedOff[] {
  const loops = findLoops(set);
  const problems: TurnedOff[] = [];
  for (const info of set) {
    const loop = loops.get(info.name);
    const problem = loop
      ? { plugin: info.name, reason: 'loop' as const, loop }
      : findProblem(info, catalog);
    if (problem !== undefined) problems.push(problem);
  }
  return problems;
}

// When several plugins are ready, the first by name goes next, so the order never changes (03 §8.1).
function sortByNeeds(set: readonly PluginInfo[]): PluginInfo[] {
  const names = new Set(set.map((info) => info.name));
  const placed = new Set<string>();
  const waiting = [...set];
  const order: PluginInfo[] = [];
  const isReady = (info: PluginInfo) =>
    pluginsToStartFirst(info).every((name) => placed.has(name) || !names.has(name));
  while (waiting.length > 0) {
    const next = waiting.find(isReady);
    if (next === undefined) throw new Error('Plugins in a loop were not removed');
    waiting.splice(waiting.indexOf(next), 1);
    order.push(next);
    placed.add(next.name);
  }
  return order;
}

/** Tells which need of this plugin is off, if any. */
export function findNeedThatIsOff(info: PluginInfo, off: ReadonlySet<string>): string | undefined {
  return info.needs.find((need) => off.has(need));
}

/** Adds needs, finds problems before any code downloads, and sorts the rest (03 §8.1). */
export function planLoad(catalog: readonly PluginInfo[], chosen: readonly string[]): LoadPlan {
  const catalogByName = indexByName(catalog);
  const turnedOff: TurnedOff[] = chosen
    .filter((name) => !catalogByName.has(name))
    .map((name) => ({ plugin: name, reason: 'notInCatalog' }));
  const set = addNeeds(catalogByName, chosen);
  turnedOff.push(...findProblems(set, catalogByName));
  const off = new Set(turnedOff.map((problem) => problem.plugin));

  const order: PluginInfo[] = [];
  for (const info of sortByNeeds(set.filter((candidate) => !off.has(candidate.name)))) {
    const need = findNeedThatIsOff(info, off);
    if (need === undefined) {
      order.push(info);
      continue;
    }
    off.add(info.name);
    turnedOff.push({ plugin: info.name, reason: 'needOff', need });
  }
  return { order, turnedOff };
}
