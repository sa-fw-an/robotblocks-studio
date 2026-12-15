// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { browserCameraDevices } from '../camera';

test('the camera paints every snapshot on one canvas', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const makeElement = vi.spyOn(document, 'createElement');
  const input = await browserCameraDevices.watch(new MediaStream());

  input.snapshot();
  input.snapshot();
  input.snapshot();

  const canvases = makeElement.mock.calls.filter(([tag]) => tag === 'canvas');
  expect(canvases).toHaveLength(1);
});
