import { isList, isPlainObject, ownField } from '@rbs/plugin-api';
import type { BlockId, EditStep, PlainObject, PlainValue, Project } from '@rbs/plugin-api';

/** Where a tool's work belongs: the tool's full name, and the tool block that opened it, if one did. */
export type WorkPlace = { tool: string; openedFrom: BlockId | undefined };

// The base's own plugin data goes under the name it already uses for its settings.
const OWNER = 'app';
// Work from a tool opened with no tool block is kept under this name, which no block has.
const NO_BLOCK = '';

function asObject(value: PlainValue | undefined): PlainObject {
  return isPlainObject(value) ? value : {};
}

/** The work of every tool in the project: by the tool's full name, then by its tool block. */
function allWork(project: Project): PlainObject {
  return asObject(asObject(project.pluginData[OWNER]).toolWork);
}

/** Whether any tool keeps work in the project. */
export function hasToolWork(project: Project): boolean {
  return Object.keys(allWork(project)).length > 0;
}

/** The work a tool keeps in the project for its tool block, or undefined when there is none. */
export function readWork(project: Project, place: WorkPlace): PlainValue | undefined {
  return ownField(asObject(allWork(project)[place.tool]), place.openedFrom ?? NO_BLOCK);
}

/** The edit step that keeps a tool's work in the project. The work of blocks that are gone goes too. */
export function makeWorkStep(
  project: Project,
  place: WorkPlace,
  work: PlainValue,
  label: string,
): EditStep {
  const kept = Object.entries(asObject(allWork(project)[place.tool])).filter(
    ([block]) => block === NO_BLOCK || Object.hasOwn(project.blocks, block),
  );
  const ofTool = { ...Object.fromEntries(kept), [place.openedFrom ?? NO_BLOCK]: work };
  const before = project.pluginData[OWNER];
  const after = { ...asObject(before), toolWork: { ...allWork(project), [place.tool]: ofTool } };
  return {
    label,
    source: 'tool',
    changes: [{ kind: 'setPluginData', plugin: OWNER, before, after }],
    focus: [],
  };
}

/** The user setting where v0.10.0 kept one tool's work, in the browser. */
export function browserWorkSetting(tool: string): string {
  return `app.toolWork.${tool}`;
}

/** The work v0.10.0 kept in the browser for this place, read until the project keeps its own. */
export function readBrowserWork(
  stored: PlainValue | undefined,
  project: Project,
  { openedFrom }: WorkPlace,
): PlainValue | undefined {
  if (!isList(stored)) return undefined;
  const kept = stored
    .filter(isPlainObject)
    .find((each) => each.project === project.id && each.from === (openedFrom ?? NO_BLOCK));
  return kept?.work;
}
