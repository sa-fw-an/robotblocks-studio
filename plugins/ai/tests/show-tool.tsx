import { act, render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { BaseParts, Kernel } from '@rbs/kernel';
import type { EditStep, Project } from '@rbs/plugin-api';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import type { ImportedSong } from '../../import-song/services';
import type { FeatureCheck } from '../../server-check/services';
import type { PreviewStep } from '../../sound/services';
import { rememberNoticeClosed } from '../remembered-notice';
import english from '../text/en.json' with { type: 'json' };
import { AskView } from '../tools/ask-view';
import { newCodeRecord, startAi } from './stand-ins';
import type { CodeRecord } from './stand-ins';

const findEnglish = makeFindWords({ ai: english });

/** What Ask did: the songs it added, the programs it put, its Play presses, the blocks it showed, the tunes it played and its edit steps. */
export type ToolRecord = {
  addedSongs: ImportedSong[];
  code: CodeRecord;
  plays: number;
  shownBlocks: string[];
  previews: PreviewStep[][];
  edits: string[];
  // The app's own actions the Builder used, and its undos.
  actions: string[];
  // Changes the project, as a learner does while the AI works.
  changeBlocks: () => void;
  // Opens another project, as a learner does while the AI works.
  openAnother: () => void;
};

/** What Ask is shown with: the server check's answer, the tool block it was opened from, and how many
 * programs fail when they are tried unseen. */
export type AskOptions = {
  check?: FeatureCheck;
  openedFrom?: string;
  // The first time Ask opens, its notice covers it, so tests start with it closed unless this is true.
  keepsNotice?: boolean;
  failuresWhenTried?: number;
  // Runs while an app action the Builder pressed is still at work.
  duringAction?: () => Promise<void>;
};

/** A plugin that is off in the app Ask is shown in. */
export const OFF_PLUGIN = { name: 'dance', title: 'Dance', description: 'Reacts to notes.' };

// What the Builder reaches of the app: its actions, Undo and Stop, and a run no one sees.
function addBuilderParts(base: BaseParts, record: ToolRecord, options: AskOptions) {
  let failuresLeft = options.failuresWhenTried ?? 0;
  base.tools.stop = () => undefined;
  base.tools.undo = () => {
    record.actions.push('undo');
    return true;
  };
  base.actions = {
    list: () => [
      { name: 'tool.phrase-maker.grid', words: 'Open Phrase maker' },
      { name: 'tool.ai.ask', words: 'Open Ask' },
    ],
    run: async (name) => {
      record.actions.push(name);
      await options.duringAction?.();
      return true;
    },
    rename: (title) => {
      record.actions.push(`rename to ${title}`);
      return Promise.resolve();
    },
    listOffPlugins: () => [OFF_PLUGIN],
    turnOnPlugins: () => undefined,
    playFrom: () => Promise.resolve(false),
  };
  base.engine.renderHeadless = () => {
    const data = { block: 'n2', code: 'emptySlot', params: {} };
    const messages = failuresLeft > 0 ? [{ name: 'run.blockFailed', data, time: 0 }] : [];
    failuresLeft -= 1;
    return Promise.resolve({ bookings: [], messages, endReason: 'finished', endTime: 0 });
  };
}

// A program that knows only the edit step Ask's own code makes: changing plugin data.
function keepProject(project: Project, edits: string[], tellChanged: () => void) {
  let current = project;
  const apply = (step: EditStep) => {
    edits.push(step.label);
    for (const change of step.changes) {
      if (change.kind !== 'setPluginData') continue;
      const { after } = change;
      current = { ...current, pluginData: after === undefined ? {} : { [change.plugin]: after } };
    }
    tellChanged();
  };
  const changeBlocks = () => {
    current = { ...current, blocks: { ...current.blocks } };
    tellChanged();
  };
  const openAnother = () => {
    current = { ...current, id: 'another' };
    tellChanged();
  };
  return { program: { read: () => current, apply }, changeBlocks, openAnother };
}

async function openAsk(kernel: Kernel, { openedFrom, keepsNotice = false }: AskOptions) {
  if (!keepsNotice) rememberNoticeClosed();
  await act(async () => {
    const toolWindow = { ...makeToolWindowStandIn(), openedFrom };
    render(<AskView api={kernel.apiFor('ai')} toolWindow={toolWindow} />);
    await Promise.resolve();
  });
}

/** Shows Ask over this project, as if opened from `openedFrom`, with the server check giving `check`. */
export async function showAsk(project: Project, options: AskOptions = {}): Promise<ToolRecord> {
  const record: ToolRecord = {
    addedSongs: [],
    code: newCodeRecord(),
    plays: 0,
    shownBlocks: [],
    previews: [],
    edits: [],
    actions: [],
    changeBlocks: () => undefined,
    openAnother: () => undefined,
  };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  const kept = keepProject(project, record.edits, () => {
    kernel.messages.send('program.changed', {});
  });
  base.program = { ...base.program, ...kept.program };
  record.changeBlocks = kept.changeBlocks;
  record.openAnother = kept.openAnother;
  addBuilderParts(base, record, options);
  base.tools.showBlock = (block) => record.shownBlocks.push(block);
  base.tools.play = () => {
    record.plays += 1;
    return Promise.resolve(true);
  };
  const kernel = await startAi({
    check: options.check,
    base,
    addedSongs: record.addedSongs,
    codeRecord: record.code,
    previews: record.previews,
  });
  await openAsk(kernel, options);
  return record;
}
