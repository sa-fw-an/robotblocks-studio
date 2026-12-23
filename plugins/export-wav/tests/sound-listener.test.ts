import { afterEach, expect, test, vi } from 'vitest';
import { openListener } from '../sound-listener';

vi.mock('../listen-worklet.ts?worker&url', () => ({ default: 'worklet.js' }));

// Four frames of sound, left and right, as the worklet sends them.
const BATCH = [new Float32Array(4), new Float32Array(4)];
const HEADER_BYTES = 44;
const BATCH_BYTES = 16;

const browser = { port: new EventTarget(), isClosed: false, canAddModule: true };

class FakeContext {
  sampleRate = 48_000;
  destination = {};
  audioWorklet = {
    addModule: () =>
      browser.canAddModule ? Promise.resolve() : Promise.reject(new Error('no worklet')),
  };
  createMediaStreamSource() {
    return { connect: () => undefined };
  }
  close() {
    browser.isClosed = true;
    return Promise.resolve();
  }
}

class FakeNode {
  port = Object.assign(browser.port, { start: () => undefined });
  connect() {}
}

function useFakeBrowser(): void {
  browser.port = new EventTarget();
  browser.isClosed = false;
  browser.canAddModule = true;
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('AudioWorkletNode', FakeNode);
}

function sendBatch(): void {
  browser.port.dispatchEvent(new MessageEvent('message', { data: BATCH }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the file holds only what was heard after the start, not the silence while Play got ready', async () => {
  useFakeBrowser();
  const listener = await openListener();
  sendBatch();

  listener.start({} as MediaStream);
  sendBatch();

  expect(listener.finish().size).toBe(HEADER_BYTES + BATCH_BYTES);
});

test('a listener that cannot open lets go of the sound card', async () => {
  useFakeBrowser();
  browser.canAddModule = false;

  await expect(openListener()).rejects.toThrow('no worklet');

  expect(browser.isClosed).toBe(true);
});
