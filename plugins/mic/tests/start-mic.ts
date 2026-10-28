import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Project, ProjectBlock } from '@rbs/plugin-api';
import type { MicReading, SoundMicService } from '../../sound/services';
import contents from '../main';
import info from '../plugin';

/** A fake microphone that says yes or no, hears a fixed reading, and records each open and close. */
export function makeFakeMic(isAllowed: boolean, reading: MicReading) {
  const events: string[] = [];
  const mic: SoundMicService = {
    open: () => {
      events.push('open');
      return Promise.resolve(isAllowed);
    },
    read: () => reading,
    close: () => events.push('close'),
    startRecording: () => Promise.resolve(false),
    stopRecording: () => Promise.resolve(undefined),
  };
  return { mic, events };
}

function projectWith(blocks: Record<string, ProjectBlock>): Project {
  const made = '2026-10-22T00:00:00Z';
  const empty = { format: 1, id: 'p_test', title: '', created: made, modified: made, app: '' };
  return { ...empty, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

/** Starts mic with a stand-in sound plugin that gives this microphone, and a project of these blocks. */
export async function startMic(mic: SoundMicService, blocks: Record<string, ProjectBlock> = {}) {
  const announced: string[] = [];
  const base = makeBaseStandIns();
  base.findText = (key) => key;
  base.announce = (words) => announced.push(words);
  base.program = { ...base.program, read: () => projectWith(blocks) };
  const soundLabel = {
    name: 'sound',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
  };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      {
        info: { ...soundLabel, needs: [] },
        load: () =>
          Promise.resolve({
            start(api) {
              api.services.provide('sound.mic', mic);
            },
          }),
      },
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  const api = kernel.apiFor(info.name);
  return {
    kernel,
    announced,
    prepare: (isHeadless: boolean) => contents.run?.prepare?.(api, { isHeadless }),
    pressStop: () => contents.run?.stopped?.(api),
  };
}
