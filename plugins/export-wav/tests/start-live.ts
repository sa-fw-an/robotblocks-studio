import { makeBaseStandIns } from '@rbs/kernel';
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import info from '../plugin';
import { ANY_PROJECT, startWithSound } from './start-wav';

function catchDownloads(): string[] {
  const downloads: string[] = [];
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  return downloads;
}

const PLAY_MILLISECONDS = 20;

/** Starts export-wav in a stand-in browser, and gives a way to press its Record and to send the run's messages. */
export async function startLive({ hasPlayStack = true } = {}) {
  const downloads = catchDownloads();
  const calls: string[] = [];
  const notified: string[] = [];
  const base = makeBaseStandIns();
  const { kernel, isReleased } = await startWithSound([], {
    ...base,
    findText: (key) => key,
    announce: () => undefined,
    notify: ({ words }) => notified.push(words),
    program: { ...base.program, read: () => ANY_PROJECT },
    tools: {
      ...base.tools,
      play: () => {
        calls.push('play');
        // Like a real Play, it is done only after the run has started.
        return new Promise((resolve) => {
          setTimeout(() => {
            resolve(hasPlayStack);
          }, PLAY_MILLISECONDS);
        });
      },
      stop: () => calls.push('stop'),
    },
  });
  const api = kernel.apiFor(info.name);
  const press = () => {
    kernel.registry.projectMenuItems.get('export-wav.record')?.act(api);
  };
  // Waits until Play was pressed, as the listener gets ready first.
  const record = async () => {
    const plays = calls.length;
    press();
    await vi.waitUntil(() => calls.length > plays, { interval: 1 });
  };
  // Messages arrive after the current step.
  const send = (name: string) =>
    act(async () => {
      kernel.messages.send(name, {});
      await Promise.resolve();
    });
  return { downloads, api, calls, notified, isReleased, press, record, send };
}
