import { isList, isPlainObject } from '@rbs/plugin-api';
import type { Incoming, IncomingSlot, PlainObject, PlainValue } from '@rbs/plugin-api';
import { findNameSlots, namesOf, renamedSlots, renameKeys } from './name-slots';
import { nameKey } from './names';
import { readVariableInfo, VARIABLE_NAME_SLOT } from './variables';
import type { VariableInfo } from './variables';

/** The incoming slots that follow a renamed variable, and the combined plugin data when the list grew. */
type CombinedVariables = { slots: IncomingSlot[]; pluginData?: PlainValue };

type Entry = { info: VariableInfo; saved: PlainObject };

// The variable list comes from a project file, so each entry is checked before use (05 §3.3).
function savedList(logicData: PlainValue | undefined): readonly PlainValue[] {
  if (!isPlainObject(logicData)) return [];
  const variables = logicData.variables;
  return isList(variables) ? variables : [];
}

function readEntries(logicData: PlainValue | undefined): Entry[] {
  return savedList(logicData).flatMap((saved) => {
    const info = readVariableInfo(saved);
    return info === undefined || !isPlainObject(saved) ? [] : [{ info, saved }];
  });
}

function isSameSetting(first: VariableInfo, second: VariableInfo): boolean {
  if (first.isJustForThisThread !== second.isJustForThisThread) return false;
  return JSON.stringify(first.startingValue) === JSON.stringify(second.startingValue);
}

// A name the project doesn't use is added; the same setting is kept once; a different setting,
// or a name the project uses with no setting, would change how one program runs, so it is renamed.
function sortEntries(incoming: Incoming, projectUsed: ReadonlySet<string>) {
  const projectEntries = readEntries(incoming.project.pluginData.logic);
  const added: Entry[] = [];
  const clashing: Entry[] = [];
  for (const entry of readEntries(incoming.incoming.pluginData.logic)) {
    const key = nameKey(entry.info.name);
    const same = projectEntries.find((other) => nameKey(other.info.name) === key);
    if (same === undefined && !projectUsed.has(key)) added.push(entry);
    else if (same === undefined || !isSameSetting(same.info, entry.info)) clashing.push(entry);
  }
  return { added, clashing };
}

function combinedData(project: Incoming['project'], added: readonly PlainObject[]): PlainValue {
  const logicData = project.pluginData.logic;
  const kept = isPlainObject(logicData) ? logicData : {};
  return { ...kept, variables: [...savedList(logicData), ...added] };
}

/** Adds the merged project's variable settings to this project's list, renaming the ones that clash. */
export function combineVariables(incoming: Incoming): CombinedVariables {
  const { project, findBlock } = incoming;
  const kind = VARIABLE_NAME_SLOT.options.kind;
  const projectSlots = findNameSlots(project, findBlock, kind);
  const incomingSlots = findNameSlots(incoming.incoming, findBlock, kind);
  const projectNames = [
    ...namesOf(projectSlots),
    ...readEntries(project.pluginData.logic).map((entry) => entry.info.name),
  ];
  const { added, clashing } = sortEntries(incoming, new Set(projectNames.map(nameKey)));
  const incomingNames = [...namesOf(incomingSlots), ...clashing.map((entry) => entry.info.name)];
  const clashingKeys = new Set(clashing.map((entry) => nameKey(entry.info.name)));
  const renames = renameKeys(clashingKeys, incomingNames, [...projectNames, ...incomingNames]);
  const renamed = clashing.map((entry) => ({
    ...entry.saved,
    name: renames.get(nameKey(entry.info.name)) ?? entry.info.name,
  }));
  const newEntries = [...added.map((entry) => entry.saved), ...renamed];
  if (newEntries.length === 0) return { slots: [] };
  return {
    slots: renamedSlots(incomingSlots, renames),
    pluginData: combinedData(project, newEntries),
  };
}
