import { useEffect } from 'react';
import type { FindText } from '../find-text';
import type { NotificationStore } from '../notifications/notification-store';
import { copyErrorDetails } from './error-details';

type FailureNoticeParts = {
  notifications: NotificationStore;
  findText: FindText;
  appVersion: string;
};

/** Shows an error notice when something fails that no part of the app caught: a thrown error,
 * or a promise that failed with nobody waiting. The browser still logs the details, and the notice copies them. */
export function useFailureNotices(parts: FailureNoticeParts): void {
  const { notifications, findText, appVersion } = parts;
  useEffect(() => {
    // The same notice again counts up in place, so a failure in a loop shows one notice.
    const showNotice = (error: unknown) => {
      const copy = {
        words: findText('window.errorDetails.copy'),
        act: () => void copyErrorDetails({ notifications, findText, appVersion }, error),
      };
      const words = findText('window.uncaughtFailure');
      notifications.notify({ kind: 'error', words, action: copy });
    };
    // An error event with no error is browser noise, like a resize loop warning or another
    // site's "Script error.", which nothing in the app can act on.
    const showErrorNotice = (event: ErrorEvent) => {
      if (event.error !== undefined && event.error !== null) showNotice(event.error);
    };
    const showPromiseNotice = (event: PromiseRejectionEvent) => {
      showNotice(event.reason);
    };
    window.addEventListener('error', showErrorNotice);
    window.addEventListener('unhandledrejection', showPromiseNotice);
    return () => {
      window.removeEventListener('error', showErrorNotice);
      window.removeEventListener('unhandledrejection', showPromiseNotice);
    };
  }, [notifications, findText, appVersion]);
}
