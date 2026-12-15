import { act, render } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, EditStep, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { CodeView } from '../tools/code-view';
import { TEST_PLUGINS } from './test-blocks';

/** What the tool did: the blocks it showed, the words it said, and the steps it applied. */
type CodeRecord = {
  shown: BlockId[];
  said: string[];
  applied: EditStep[];
  unsavedWork: boolean[];
  // How many times the tool read the project.
  reads: number;
};

function findEnglish(fullKey: string): string {
  let found: PlainValue = { [info.name]: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

function fakeWindow(record: CodeRecord): ToolWindow {
  return {
    openedFrom: undefined,
    mode: 'floating',
    saved: undefined,
    savedWork: undefined,
    saveWork: () => undefined,
    save: () => undefined,
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
}

/** Shows the Code tool on a project, and gives a way to change the project as the Program would. */
export async function showCode(project: Project) {
  const record: CodeRecord = { shown: [], said: [], applied: [], unsavedWork: [], reads: 0 };
  const shown = { project };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.showBlock = (id) => record.shown.push(id);
  base.announce = (words) => record.said.push(words);
  base.notify = (notification) => record.said.push(notification.words);
  base.program = {
    ...base.program,
    read: () => {
      record.reads += 1;
      return shown.project;
    },
    apply: (step) => record.applied.push(step),
  };
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, ...TEST_PLUGINS],
    chosen: [info.name, ...TEST_PLUGINS.map((plugin) => plugin.info.name)],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  render(<CodeView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  // Acts out the Program: the project changes, then program.changed comes after the step.
  const changeProject = async (next: Project) => {
    shown.project = next;
    await act(async () => {
      kernel.messages.send('program.changed', {});
      await Promise.resolve();
    });
  };
  return { record, changeProject };
}
