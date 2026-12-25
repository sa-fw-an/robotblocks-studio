import type { Dialog, DialogProps } from './planet-dialogs';
import type { Planet } from './use-planet';

/** Closes the open dialog, asks the person to sign in, and opens `dialog` once they have. */
export function askAfterSignIn(
  planet: Planet,
  ask: DialogProps<Dialog['kind']>['ask'],
  dialog: Dialog,
): void {
  ask(null);
  planet.state.askToSignIn(() => {
    ask(dialog);
    return Promise.resolve('done.signedIn');
  });
}
