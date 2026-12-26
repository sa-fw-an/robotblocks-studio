import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns } from '@rbs/kernel';
import type { BlockId, EditStep, PlainValue, Project, ToolWindow } from '@rbs/plugin-api';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { CodeView } from '../tools/code-view';
import { makeProject } from './make-project';
import { TEST_PLUGINS } from './test-blocks';

/** What the tool did: the blocks it showed, the words it said, the steps it applied, and its Play presses. */
type CodeRecord = {
  shown: BlockId[];
  said: string[];
  applied: EditStep[];
  unsavedWork: boolean[];
  // How many times the tool read the project.
  reads: number;
  plays: number;
  // What the stand-in Play gives back: whether a stack started.
  playStarts: boolean;
  // Each project played without saving, with the blocks it pauses at.
  ran: { project: Project; pauseAt: readonly BlockId[] }[];
  // Each press of Stop, Step or Continue.
  controls: string[];
};

const findEnglish = makeFindWords({ [info.name]: english });

function fakeWindow(record: CodeRecord): ToolWindow {
  return {
    openedFrom: undefined,
    saved: undefined,
    savedWork: undefined,
    saveWork: () => undefined,
    save: () => undefined,
    setUnsavedWork: (hasUnsavedWork) => record.unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
}

// Base parts that keep what the tool did in `record`, and read the project from `readProject`.
function recordingBase(record: CodeRecord, readProject: () => Project) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools.showBlock = (id) => record.shown.push(id);
  base.announce = (words) => record.said.push(words);
  base.notify = (notification) => record.said.push(notification.words);
  base.tools.play = () => {
    record.plays += 1;
    return Promise.resolve(record.playStarts);
  };
  base.tools.playProject = (project, options) => {
    record.ran.push({ project, pauseAt: options?.pauseAt ?? [] });
    return Promise.resolve(record.playStarts);
  };
  base.tools.stop = () => record.controls.push('stop');
  base.tools.step = () => {
    record.controls.push('step');
    return Promise.resolve();
  };
  base.tools.resume = () => record.controls.push('resume');
  base.engine = { ...base.engine, status: () => 'stopped' };
  base.program = {
    ...base.program,
    read: () => {
      record.reads += 1;
      return readProject();
    },
    apply: (step) => record.applied.push(step),
  };
  return base;
}

/** Shows the Code tool on a project, and gives a way to change the project as the Program would. */
export async function showCode(project: Project) {
  const record: CodeRecord = {
    shown: [],
    said: [],
    applied: [],
    unsavedWork: [],
    reads: 0,
    plays: 0,
    playStarts: true,
    ran: [],
    controls: [],
  };
  const shown = { project };
  const base = recordingBase(record, () => shown.project);
  const kernel = await startWithBase(
    [{ info, load: () => Promise.resolve(contents) }, ...TEST_PLUGINS],
    [info.name, ...TEST_PLUGINS.map((plugin) => plugin.info.name)],
    base,
  );
  render(<CodeView api={kernel.apiFor(info.name)} toolWindow={fakeWindow(record)} />);
  // Acts out the Program: the project changes, then program.changed comes after the step.
  const changeProject = async (next: Project) => {
    shown.project = next;
    await act(async () => {
      kernel.messages.send('program.changed', {});
      await Promise.resolve();
    });
  };
  // Acts out a run's message, as the engine or a plugin would send it.
  const sendMessage = (name: string, data: PlainValue) => {
    kernel.messages.send(name, data);
  };
  return { record, changeProject, sendMessage };
}

export const ONE_CLEAR = makeProject({ b1: { name: 'turtle.clear' } }, ['b1']);

/** Shows the tool on one clear block, presses Edit code, and types `text`. */
export async function editCode(text: string) {
  const shown = await showCode(ONE_CLEAR);
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Code to make into blocks' }), {
    target: { value: text },
  });
  return shown;
}
