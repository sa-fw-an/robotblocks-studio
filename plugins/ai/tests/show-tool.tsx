import { act, render } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, Project, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { ComponentType } from 'react';
import type { ImportedSong } from '../../import-song/services';
import type { FeatureCheck } from '../../server-check/services';
import english from '../text/en.json' with { type: 'json' };
import { newCodeRecord, startAi } from './stand-ins';
import type { CodeRecord } from './stand-ins';

const TOOL_WINDOW: ToolWindow = makeToolWindowStandIn();

function findEnglish(fullKey: string): string {
  let found: PlainValue = { ai: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

/** What a shown tool did: the songs it added, the programs it put, and its Play presses. */
export type ToolRecord = { addedSongs: ImportedSong[]; code: CodeRecord; plays: number };

/** Shows one of the plugin's tool views over this project, with the server check giving `check`. */
export async function showTool(
  View: ComponentType<ToolProps>,
  project: Project,
  check?: FeatureCheck,
): Promise<ToolRecord> {
  const record: ToolRecord = { addedSongs: [], code: newCodeRecord(), plays: 0 };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = { ...base.program, read: () => project };
  base.tools.play = () => {
    record.plays += 1;
    return Promise.resolve(true);
  };
  const kernel = await startAi(check, base, record.addedSongs, record.code);
  await act(async () => {
    render(<View api={kernel.apiFor('ai')} toolWindow={TOOL_WINDOW} />);
    await Promise.resolve();
  });
  return record;
}
