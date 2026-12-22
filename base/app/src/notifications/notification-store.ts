import type { WindowNotification } from '@rbs/kernel';
import type { NotificationKind } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';

/** A notification to show. One with `progress`, from 0 to 1, has a bar and stays until it is dismissed. */
type NewNotification = WindowNotification & { progress?: number };

/** A notification the window shows, with how many times it was sent while it showed: "×3". */
export type ShownNotification = NewNotification & { id: number; count: number };

/** The window's notifications: plugins and the App add them, the window shows them, and each leaves when closed. */
export type NotificationStore = {
  /** Shows a notification and gives back its id. One that is showing already counts up instead. */
  notify: (notification: NewNotification) => number;
  /** Moves the bar of a notification that has one. */
  showProgress: (id: number, progress: number) => void;
  dismiss: (id: number) => void;
  read: () => readonly ShownNotification[];
  subscribe: (listener: () => void) => () => void;
};

// At most 3 toasts at once; older ones leave first.
const MOST_TOASTS = 3;

/** Info and success are small toasts that leave by themselves; warnings and errors are banners that stay. */
export function isToast(kind: NotificationKind): boolean {
  return kind === 'info' || kind === 'success';
}

function isSame(first: WindowNotification, second: WindowNotification): boolean {
  return first.kind === second.kind && first.words === second.words;
}

// Adding a toast past the most takes the oldest toast away.
function addTo(shown: readonly ShownNotification[], added: ShownNotification): ShownNotification[] {
  // A bar is still working, so it never leaves to make room.
  const toasts = shown.filter(({ kind, progress }) => isToast(kind) && progress === undefined);
  const isFull = isToast(added.kind) && toasts.length >= MOST_TOASTS;
  const oldest = isFull ? toasts[0] : undefined;
  return [...shown.filter((notification) => notification !== oldest), added];
}

/** Makes the store. Screen readers hear each new notification through the one announcer; errors cut in. */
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
      // The same one sent again, even 100 times by a loop, counts up in place and is not heard again.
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
    showProgress: (id, progress) => {
      change(shown.map((showing) => (showing.id === id ? { ...showing, progress } : showing)));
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
