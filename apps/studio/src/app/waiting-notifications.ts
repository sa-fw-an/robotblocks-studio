import type { WindowNotification } from '@rbs/kernel';

type FindText = (fullKey: string) => string;

/** Plugins' notifications while the app starts: each waits until the App hands its words to the base. */
export type WaitingNotifications = {
  /** Shows a notification, or keeps it while the words have not arrived. */
  notify: (notification: WindowNotification) => void;
  /** Shows the kept notifications in these words. Every later one shows at once. */
  showInWords: (findText: FindText) => void;
};

// Until the App hands over its words, the base puts each key where its words go, so a kept one holds keys.
function inWords(notification: WindowNotification, findText: FindText): WindowNotification {
  const { action } = notification;
  return {
    ...notification,
    words: findText(notification.words),
    action: action === undefined ? undefined : { ...action, words: findText(action.words) },
  };
}

/** Keeps the notifications a plugin sends before the words arrive, as a link to a project can at start. */
export function waitForWords(
  notify: (notification: WindowNotification) => void,
): WaitingNotifications {
  const waiting: WindowNotification[] = [];
  let hasWords = false;
  return {
    notify: (notification) => {
      if (hasWords) notify(notification);
      else waiting.push(notification);
    },
    showInWords: (findText) => {
      if (hasWords) return;
      hasWords = true;
      for (const notification of waiting.splice(0)) notify(inWords(notification, findText));
    },
  };
}
