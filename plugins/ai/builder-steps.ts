import { clearProjectChanges } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { CodeService, PutWay } from '../code/services';

/** What the AI asked the app to do, checked. */
export type BuilderPlan = {
  code?: string;
  way: PutWay;
  isUndoing: boolean;
  isStopping: boolean;
  isClearing: boolean;
  isNewProject: boolean;
  isPlaying: boolean;
  // The project's new title.
  title?: string;
  // Names of the app's own actions, like opening a tool.
  appActions: string[];
};

/** The app's own action that opens a new project. It goes first, so a program goes in the new one. */
export const NEW_PROJECT = 'app.newProject';

/** One thing the Builder did, or why it couldn't, in words, and whether it worked: a tool whose button is off can't open. */
export type BuilderStep = { words: string; isDone: boolean };

function clearWorkspace(api: PluginApi): string {
  const project = api.program.read();
  if (project.stacks.length === 0) return 'alreadyEmpty';
  const changes = clearProjectChanges(project);
  api.program.apply({ label: 'ai.edits.clear', source: 'tool', changes, focus: [] });
  return 'cleared';
}

// The program was read before, so it can only go in. Clearing first is part of replacing: one undo takes both back.
function putProgram(api: PluginApi, code: string, way: PutWay): string {
  api.services.get<CodeService>('code').put(code, way);
  return way === 'replace' ? 'made' : 'added';
}

async function runAppAction(api: PluginApi, name: string): Promise<BuilderStep> {
  const words = api.actions.list().find((action) => action.name === name)?.words ?? name;
  const isDone = await api.actions.run(name);
  // A button's words say what to press, like "Open Live score", so they say too if it is done.
  const key = isDone ? 'builder.did' : 'builder.notDone';
  return { words: api.text.find(key).replace('{step}', () => words), isDone };
}

// Changes the blocks, and gives the key of what happened, or undefined when the plan changes none.
function changeBlocks(api: PluginApi, plan: BuilderPlan): string | undefined {
  if (plan.code !== undefined) return putProgram(api, plan.code, plan.way);
  return plan.isClearing ? clearWorkspace(api) : undefined;
}

// A step in this plugin's own words.
function ownStep(api: PluginApi, key: string, isDone = true): BuilderStep {
  return { words: api.text.find(`builder.steps.${key}`), isDone };
}

// Undo and Stop come first: a run of blocks that are gone makes no sense, so it stops before they change.
function goBackAndStop(api: PluginApi, plan: BuilderPlan): BuilderStep[] {
  const steps: BuilderStep[] = [];
  if (plan.isUndoing) {
    const isUndone = api.tools.undo();
    steps.push(ownStep(api, isUndone ? 'undone' : 'nothingToUndo', isUndone));
  }
  if (plan.isStopping || plan.isClearing || plan.code !== undefined) api.tools.stop();
  if (plan.isStopping) steps.push(ownStep(api, 'stopped'));
  return steps;
}

async function rename(api: PluginApi, title: string | undefined): Promise<BuilderStep[]> {
  if (title === undefined || title === api.program.read().title) return [];
  await api.actions.rename(title);
  return [ownStep(api, 'renamed')];
}

/** Does what the plan says, in an order that makes sense, and gives each thing done. Once `stop` aborts, no app action or Play starts. */
export async function carryOut(
  api: PluginApi,
  plan: BuilderPlan,
  stop: AbortSignal,
): Promise<BuilderStep[]> {
  const steps = goBackAndStop(api, plan);
  if (plan.isNewProject) steps.push(await runAppAction(api, NEW_PROJECT));
  const changed = changeBlocks(api, plan);
  if (changed !== undefined) steps.push(ownStep(api, changed));
  steps.push(...(await rename(api, plan.title)));
  for (const name of plan.appActions) {
    if (!stop.aborted) steps.push(await runAppAction(api, name));
  }
  if (plan.isPlaying && !stop.aborted) {
    const isPlaying = await api.tools.play();
    steps.push(ownStep(api, isPlaying ? 'playing' : 'notPlaying', isPlaying));
  }
  return steps;
}
