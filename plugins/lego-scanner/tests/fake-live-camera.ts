import type { CameraStreamService, CameraStreamState } from '../../camera/services';

/** A fake `camera.stream`: says yes or no at once, and records each start and stop. */
export function fakeLiveCamera(isAllowed = true) {
  const events: string[] = [];
  const listeners = new Set<() => void>();
  let state: CameraStreamState = 'off';
  const changeState = (next: CameraStreamState) => {
    state = next;
    for (const onChange of listeners) onChange();
  };
  const service: CameraStreamService = {
    start: () => {
      events.push('start');
      changeState(isAllowed ? 'live' : 'refused');
      return Promise.resolve(isAllowed ? new MediaStream() : undefined);
    },
    stop: () => {
      events.push('stop');
      changeState('off');
    },
    state: () => state,
    listen: (onChange) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
  };
  const turnOff = () => {
    changeState('off');
  };
  return { service, events, turnOff };
}
