import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import type { StagePictureService } from '../../stage/services';
import contents from '../main';
import info from '../plugin';
import { standIn } from './start-video';

/** Starts export-video with a stand-in stage that counts its `paintNow` calls, and keeps each notification's words. `others` are more stand-in plugins, like sound. */
export async function startRecording(others: CatalogEntry[] = []) {
  const painted = { count: 0 };
  const notified: string[] = [];
  const settings = new Map<string, PlainValue>();
  const picture: Pick<StagePictureService, 'paintNow'> = {
    paintNow() {
      painted.count += 1;
      return Promise.resolve();
    },
  };
  const stage = standIn('stage', (api) => {
    api.services.provide('stage.picture', picture);
  });
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, stage, ...others],
    chosen: [info.name, ...others.map((other) => other.info.name)],
    base: {
      ...makeBaseStandIns(),
      findText: (key) => key,
      notify: ({ words }) => notified.push(words),
      readSetting: (fullName, setting) => settings.get(fullName) ?? setting.default,
      changeUserSetting: (fullName, value) => settings.set(fullName, value),
    },
    reportError: (error) => {
      throw error;
    },
  });
  return { kernel, api: kernel.apiFor(info.name), painted, notified };
}
