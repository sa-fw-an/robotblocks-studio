import { useEffect } from 'react';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';

/** Shows an error notice when something fails that no part of the app caught: a thrown error,
 * or a promise that failed with nobody waiting. The browser still logs the details. */
export function useFailureNotices(notifications: NotificationStore, findText: FindText): void {
  useEffect(() => {
    // The same notice again counts up in place, so a failure in a loop shows one notice.
    const showNotice = () => {
      notifications.notify({ kind: 'error', words: findText('window.uncaughtFailure') });
    };
    // An error event with no error is browser noise, like a resize loop warning or another
    // site's "Script error.", which nothing in the app can act on.
    const showErrorNotice = (event: ErrorEvent) => {
      if (event.error !== undefined && event.error !== null) showNotice();
    };
    window.addEventListener('error', showErrorNotice);
    window.addEventListener('unhandledrejection', showNotice);
    return () => {
      window.removeEventListener('error', showErrorNotice);
      window.removeEventListener('unhandledrejection', showNotice);
    };
  }, [notifications, findText]);
}
