import type { WindowNotification } from '@rbs/kernel';
import type { NotificationKind } from '@rbs/plugin-api';
import type { Announcer, Loudness } from '../access/announcer';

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

// Two that wait for an answer may read the same, and still ask about two things.
function isSame(first: WindowNotification, second: WindowNotification): boolean {
  if (first.until !== undefined || second.until !== undefined) return false;
  return first.kind === second.kind && first.words === second.words;
}

/** A toast that leaves by itself: not one that still works, or waits for an answer. */
export function isPassing({ kind, progress, until }: ShownNotification): boolean {
  return isToast(kind) && progress === undefined && until === undefined;
}

// Adding a toast past the most takes the oldest toast away.
function addTo(shown: readonly ShownNotification[], added: ShownNotification): ShownNotification[] {
  const toasts = shown.filter(isPassing);
  const isFull = isPassing(added) && toasts.length >= MOST_TOASTS;
  const oldest = isFull ? toasts[0] : undefined;
  return [...shown.filter((notification) => notification !== oldest), added];
}

function loudnessOf({ kind }: NewNotification): Loudness {
  return kind === 'error' ? 'assertive' : 'polite';
}

function countUp(
  shown: readonly ShownNotification[],
  same: ShownNotification,
  { action }: NewNotification,
): ShownNotification[] {
  const counted = { ...same, action, count: same.count + 1 };
  return shown.map((showing) => (showing === same ? counted : showing));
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

  function dismiss(id: number): void {
    change(shown.filter((notification) => notification.id !== id));
  }

  return {
    notify: (notification) => {
      // The same one sent again, even 100 times by a loop, counts up in place and is not heard again.
      const same = shown.find((showing) => isSame(showing, notification));
      if (same !== undefined) {
        change(countUp(shown, same, notification));
        return same.id;
      }
      lastId += 1;
      const id = lastId;
      change(addTo(shown, { ...notification, id, count: 1 }));
      notification.until?.addEventListener('abort', () => {
        dismiss(id);
      });
      announcer.announce(notification.words, loudnessOf(notification));
      return id;
    },
    showProgress: (id, progress) => {
      change(shown.map((showing) => (showing.id === id ? { ...showing, progress } : showing)));
    },
    dismiss,
    read: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
