import { render } from '@testing-library/react';
import { makeApiStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  EditStep,
  PlainValue,
  PluginApi,
  Project,
  SentMessage,
} from '@rbs/plugin-api';
import { LESSONS } from '../lessons';
import { makeProject } from './checks-projects';
import english from '../text/en.json' with { type: 'json' };
import { LessonsTool } from '../tools/lessons-tool';

/** Finds this plugin's English words by a key inside the plugin, as `api.text.find` does. */
export function findEnglish(key: string): string {
  let found: PlainValue = english;
  for (const part of key.split('.')) {
    if (!isPlainObject(found)) return key;
    found = found[part] ?? key;
  }
  return typeof found === 'string' ? found : key;
}

// Every block any lesson starts from, so no lesson finds a plugin turned off.
function everyStarterBlock(): { name: string; definition: BlockDefinition }[] {
  const names = new Set(
    LESSONS.flatMap((lesson) => Object.values(lesson.starter.blocks).map((block) => block.name)),
  );
  return [...names].map((name) => ({
    name,
    definition: { name, palette: 'test', shape: 'command' },
  }));
}

type ShowOptions = { project?: Project; saved?: PlainValue; isEveryPluginOn?: boolean };

/** Shows the Lessons tool on stand-ins: a project that changes only when a test says, and a record of what was asked. */
export function showLessons({
  project = makeProject({}, []),
  saved,
  isEveryPluginOn = true,
}: ShowOptions = {}) {
  const applied: EditStep[] = [];
  const kept: PlainValue[] = [];
  const listeners: ((message: SentMessage) => void)[] = [];
  const state = { project };
  const stand = makeApiStandIns();
  const api: PluginApi = {
    ...stand,
    text: { find: findEnglish, pluginTitle: (plugin) => plugin },
    program: { ...stand.program, read: () => state.project, apply: (step) => applied.push(step) },
    blocks: { list: () => (isEveryPluginOn ? everyStarterBlock() : []) },
    messages: {
      send: () => undefined,
      on: (name, listener) => {
        if (name === 'program.changed') listeners.push(listener);
        return () => undefined;
      },
    },
  };
  const toolWindow = {
    ...makeToolWindowStandIn(),
    saved,
    save: (value: PlainValue) => kept.push(value),
  };
  render(<LessonsTool api={api} toolWindow={toolWindow} />);
  const changeProject = (changed: Project) => {
    state.project = changed;
    for (const listener of listeners) listener({ name: 'program.changed', data: null });
  };
  return { applied, kept, changeProject };
}
