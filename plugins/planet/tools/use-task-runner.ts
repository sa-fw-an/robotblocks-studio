import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { goToBlocks } from '../planet-address';
import { readSession } from '../own-projects';
import { NOT_SHARED, SIGN_IN } from '../planet-request';
import type { PlanetState } from '../planet-state';
import { isPageShown } from '../shown-screens';
import { syncAndTell } from '../watch-online';

/** Starts a task. It gives back the text key that says how it went, or null when the form it is for says that. */
export type Run = (task: () => Promise<string | null>) => void;

// These opened a project, or added one to the project that is open, so the blocks come into view.
const OPENED = ['done.opened', 'done.offerOpened', 'done.remixOpened', 'done.remixKept'];

/** One task at a time: the buttons wait while one runs, and how it went is said when it ends. With the Planet page
 * closed, it is said as a notification. A task that went well is a good time to send drafts. */
export function useTaskRunner(api: PluginApi, state: PlanetState) {
  const [message, setMessage] = useState('');
  const [isBusy, setBusy] = useState(false);
  const say = (key: string) => {
    setMessage(api.text.find(key));
  };
  const hush = () => {
    setMessage('');
  };
  function finish(key: string): void {
    if (OPENED.includes(key)) goToBlocks(state);
    if (!isPageShown(state.readShown())) api.notify(key);
    if (key.startsWith('done.') && navigator.onLine) void syncAndTell(api);
  }
  // Signed out, a project that is not shared may still be the person's own.
  const needsSignIn = (key: string) =>
    key === SIGN_IN || (key === NOT_SHARED && readSession(state) === undefined);
  const run: Run = (task) => {
    setBusy(true);
    say('done.working');
    void task()
      .catch(() => 'problems.other')
      .then((key) => {
        setBusy(false);
        if (key === null) {
          hush();
          return;
        }
        say(key);
        // The same task runs again after signing in, so nothing the person typed is lost.
        if (needsSignIn(key)) state.askToSignIn(task);
        else finish(key);
      });
  };
  return { message, isBusy, say, hush, run };
}
