import { askForStream, letGo } from './camera';
import type { CameraDevices } from './camera';
import type { CameraStreamService, CameraStreamState } from './services';

/** The live camera for tools: one stream at a time, with its state for the tool to show. */
export function makeLiveStream(devices: CameraDevices): CameraStreamService {
  let state: CameraStreamState = 'off';
  let stream: MediaStream | undefined;
  let asking: Promise<MediaStream | undefined> | undefined;
  const listeners = new Set<() => void>();

  function changeState(next: CameraStreamState): void {
    state = next;
    for (const onChange of listeners) onChange();
  }

  // Stop may come while the user is still answering: then the stream is let go as soon as it comes.
  async function ask(): Promise<MediaStream | undefined> {
    const answer = await askForStream(devices);
    asking = undefined;
    if (state !== 'asking') {
      letGo(answer);
      return undefined;
    }
    stream = answer;
    changeState(answer === undefined ? 'refused' : 'live');
    return answer;
  }

  return {
    start() {
      if (stream !== undefined) return Promise.resolve(stream);
      changeState('asking');
      // A second click while the user is still answering waits for the same answer.
      return (asking ??= ask());
    },
    stop() {
      letGo(stream);
      stream = undefined;
      changeState('off');
    },
    state: () => state,
    listen(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
  };
}
