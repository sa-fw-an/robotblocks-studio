import type { Page } from '@playwright/test';

/** Each stream a test's stand-in kept in `window.rbsStreams`, as the states of its tracks, like ['live'] or ['ended']. */
export function readTrackStates(page: Page): Promise<string[][]> {
  return page.evaluate(() => {
    const streams: unknown = Reflect.get(window, 'rbsStreams');
    // Each test's stand-in puts only streams there, so it is a list of streams.
    return (streams as MediaStream[]).map((stream) =>
      stream.getTracks().map((track) => track.readyState),
    );
  });
}
