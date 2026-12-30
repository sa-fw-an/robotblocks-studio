import { render } from '@testing-library/react';
import { makeApiStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { BlockDefinition, PlainValue, PluginApi, Project, SentMessage } from '@rbs/plugin-api';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { LESSONS } from '../lessons';
import { makeProject } from './checks-projects';
import english from '../text/en.json' with { type: 'json' };
import { LessonsTool } from '../tools/lessons-tool';

/** Finds this plugin's English words by a key inside the plugin, as `api.text.find` does. */
export const findEnglish = makeFindWords(english);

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

type ShowOptions = {
  project?: Project;
  saved?: PlainValue;
  isEveryPluginOn?: boolean;
  // Stands in for a browser with no room to keep the old project.
  isDiskFull?: boolean;
};

/** Shows the Lessons tool on stand-ins: a project that changes only when a test says, and a record of what was asked. */
export function showLessons({
  project = makeProject({}, []),
  saved,
  isEveryPluginOn = true,
  isDiskFull = false,
}: ShowOptions = {}) {
  const opened: Project[] = [];
  const kept: PlainValue[] = [];
  const listeners: ((message: SentMessage) => void)[] = [];
  const turnedOn: string[] = [];
  const state = { project };
  const stand = makeApiStandIns();
  const api: PluginApi = {
    ...stand,
    actions: { ...stand.actions, turnOnPlugins: (plugins) => turnedOn.push(...plugins) },
    text: { find: findEnglish, pluginTitle: (plugin) => plugin, findOf: () => undefined },
    program: { ...stand.program, read: () => state.project },
    files: {
      ...stand.files,
      replaceOpen: (text) => {
        if (isDiskFull) return Promise.reject(new Error('The disk is full'));
        opened.push(JSON.parse(text) as Project); // The lesson's own text.
        return Promise.resolve();
      },
    },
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
  const { rerender } = render(<LessonsTool api={api} toolWindow={toolWindow} />);
  // The app gives a tool a new api when the plugins change.
  const bringPlugins = () => {
    const newApi = { ...api, blocks: { list: everyStarterBlock } };
    rerender(<LessonsTool api={newApi} toolWindow={toolWindow} />);
  };
  const changeProject = (changed: Project) => {
    state.project = changed;
    for (const listener of listeners) listener({ name: 'program.changed', data: null });
  };
  return { opened, kept, turnedOn, changeProject, bringPlugins };
}
