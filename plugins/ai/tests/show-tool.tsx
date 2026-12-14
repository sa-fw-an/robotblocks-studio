import { act, render } from '@testing-library/react';
import { makeBaseStandIns } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, Project, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { ComponentType } from 'react';
import type { ImportedSong } from '../../import-song/services';
import type { FeatureCheck } from '../../server-check/services';
import english from '../text/en.json' with { type: 'json' };
import { startAi } from './stand-ins';

const TOOL_WINDOW: ToolWindow = {
  openedFrom: undefined,
  mode: 'floating',
  saved: undefined,
  savedWork: undefined,
  saveWork: () => undefined,
  save: () => undefined,
  setUnsavedWork: () => undefined,
  close: () => undefined,
};

function findEnglish(fullKey: string): string {
  let found: PlainValue = { ai: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

/** Shows one of the plugin's tool views over this project, with the server check giving `check`.
 * Each song the tool adds goes in `addedSongs`. */
export async function showTool(
  View: ComponentType<ToolProps>,
  project: Project,
  check?: FeatureCheck,
  addedSongs: ImportedSong[] = [],
): Promise<void> {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.program = { ...base.program, read: () => project };
  const kernel = await startAi(check, base, addedSongs);
  await act(async () => {
    render(<View api={kernel.apiFor('ai')} toolWindow={TOOL_WINDOW} />);
    await Promise.resolve();
  });
}
