import { act, render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { EditStep, PlainValue, Project } from '@rbs/plugin-api';
import type { ImportedSong } from '../../import-song/services';
import type { FeatureCheck } from '../../server-check/services';
import type { PreviewStep } from '../../sound/services';
import english from '../text/en.json' with { type: 'json' };
import { AskView } from '../tools/ask-view';
import { newCodeRecord, startAi } from './stand-ins';
import type { CodeRecord } from './stand-ins';

function findEnglish(fullKey: string): string {
  let found: PlainValue = { ai: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

/** What Ask did: the songs it added, the programs it put, its Play presses, the blocks it showed, the tunes it played and its edit steps. */
export type ToolRecord = {
  addedSongs: ImportedSong[];
  code: CodeRecord;
  plays: number;
  shownBlocks: string[];
  previews: PreviewStep[][];
  edits: string[];
};

/** What Ask is shown with: the server check's answer, and the tool block it was opened from. */
export type AskOptions = { check?: FeatureCheck; openedFrom?: string };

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
  return { read: () => current, apply };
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
  };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  const kept = keepProject(project, record.edits, () => {
    kernel.messages.send('program.changed', {});
  });
  base.program = { ...base.program, ...kept };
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
  await act(async () => {
    const toolWindow = { ...makeToolWindowStandIn(), openedFrom: options.openedFrom };
    render(<AskView api={kernel.apiFor('ai')} toolWindow={toolWindow} />);
    await Promise.resolve();
  });
  return record;
}
