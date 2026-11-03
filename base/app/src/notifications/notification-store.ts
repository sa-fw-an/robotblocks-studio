import type { WindowNotification } from '@rbs/kernel';
import type { NotificationKind } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';

/** A notification the window shows, with how many times it was sent while it showed: "×3" (09 §10.1). */
export type ShownNotification = WindowNotification & { id: number; count: number };

/** The window's notifications: plugins and the App add them, the window shows them, and each leaves when closed. */
export type NotificationStore = {
  /** Shows a notification and gives back its id. One that is showing already counts up instead. */
  notify: (notification: WindowNotification) => number;
  dismiss: (id: number) => void;
  read: () => readonly ShownNotification[];
  subscribe: (listener: () => void) => () => void;
};

// At most 3 toasts at once; older ones leave first (09 §10.1).
const MOST_TOASTS = 3;

/** Info and success are small toasts that leave by themselves; warnings and errors are banners that stay (09 §10.1). */
export function isToast(kind: NotificationKind): boolean {
  return kind === 'info' || kind === 'success';
}

function isSame(first: WindowNotification, second: WindowNotification): boolean {
  return first.kind === second.kind && first.words === second.words;
}

// Adding a toast past the most takes the oldest toast away.
function addTo(shown: readonly ShownNotification[], added: ShownNotification): ShownNotification[] {
  const toasts = shown.filter((notification) => isToast(notification.kind));
  const isFull = isToast(added.kind) && toasts.length >= MOST_TOASTS;
  const oldest = isFull ? toasts[0] : undefined;
  return [...shown.filter((notification) => notification !== oldest), added];
}

/** Makes the store. Screen readers hear each new notification through the one announcer; errors cut in (09 §13.1). */
export function makeNotificationStore(announcer: Pick<Announcer, 'announce'>): NotificationStore {
  let shown: readonly ShownNotification[] = [];
  let lastId = 0;
  const listeners = new Set<() => void>();

  function change(next: readonly ShownNotification[]): void {
    shown = next;
    for (const listener of listeners) listener();
  }

  return {
    notify: (notification) => {
      // The same one sent again, even 100 times by a loop, counts up in place and is not heard again (09 §14).
      const same = shown.find((showing) => isSame(showing, notification));
      if (same !== undefined) {
        const counted = { ...same, action: notification.action, count: same.count + 1 };
        change(shown.map((showing) => (showing === same ? counted : showing)));
        return same.id;
      }
      lastId += 1;
      change(addTo(shown, { ...notification, id: lastId, count: 1 }));
      announcer.announce(
        notification.words,
        notification.kind === 'error' ? 'assertive' : 'polite',
      );
      return lastId;
    },
    dismiss: (id) => {
      change(shown.filter((notification) => notification.id !== id));
    },
    read: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
