import './notifications.css';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { FocusEvent, ReactNode } from 'react';
import { Icon, IconButton } from '@rbs/plugin-api';
import type { NotificationKind } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { fillWords } from '../window/language-files';
import { isToast } from './notification-store';
import type { NotificationStore, ShownNotification } from './notification-store';

// Info stays 5 s and success 3 s; warnings and errors stay until closed.
const TOAST_MILLISECONDS: Partial<Record<NotificationKind, number>> = { info: 5000, success: 3000 };

type CardProps = {
  notification: ShownNotification;
  findText: FindText;
  dismiss: NotificationStore['dismiss'];
};

// A toast waits while the pointer or the focus is on it, then takes its full time again.
function useToastTimer({ notification, dismiss }: CardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const { id, kind, count, progress } = notification;
  const isWorking = progress !== undefined;
  useEffect(() => {
    const wait = TOAST_MILLISECONDS[kind];
    if (wait === undefined || isWorking || isHovered || isFocused) return;
    // A repeat counts up and starts the time again, since `count` changed.
    const timer = window.setTimeout(() => {
      dismiss(id);
    }, wait);
    return () => {
      window.clearTimeout(timer);
    };
  }, [id, kind, count, isWorking, isHovered, isFocused, dismiss]);
  return {
    onPointerEnter: () => {
      setIsHovered(true);
    },
    onPointerLeave: () => {
      setIsHovered(false);
    },
    onFocus: () => {
      setIsFocused(true);
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      const next = event.relatedTarget;
      setIsFocused(next instanceof Node && event.currentTarget.contains(next));
    },
  };
}

// "×3" when the same notification came three times while it showed.
function Count({ count, findText }: { count: number; findText: FindText }): ReactNode {
  if (count === 1) return null;
  const words = fillWords(findText('window.notifications.count'), { count });
  return <span className="rbs-notification-count">{words}</span>;
}

function NotificationCard(props: CardProps): ReactNode {
  const { notification, findText, dismiss } = props;
  const { action, progress } = notification;
  const timer = useToastTimer(props);
  const pressAction = () => {
    action?.act();
    // The action answers a toast, so it goes. A banner's action may be wanted again, like a download.
    if (isToast(notification.kind) && progress === undefined) dismiss(notification.id);
  };
  return (
    <div className="rbs-notification" data-kind={notification.kind} {...timer}>
      {notification.kind === 'error' && <Icon name="alert" />}
      <p className="rbs-notification-words">
        {notification.words} <Count count={notification.count} findText={findText} />
      </p>
      {action !== undefined && (
        <button type="button" className="rbs-notification-action" onClick={pressAction}>
          {action.words}
        </button>
      )}
      {progress === undefined ? (
        <IconButton
          icon="close"
          label={findText('window.notifications.close')}
          onClick={() => {
            dismiss(notification.id);
          }}
        />
      ) : (
        <progress value={progress} aria-label={notification.words} />
      )}
    </div>
  );
}

type NotificationsProps = { store: NotificationStore; findText: FindText };

/** The `notifications` space: banners under the toolbar, and toasts over the top of the blocks. */
export function Notifications({ store, findText }: NotificationsProps): ReactNode {
  const shown = useSyncExternalStore(store.subscribe, store.read);
  // They never take the focus and add no live region: the one announcer speaks them.
  const draw = (notification: ShownNotification) => (
    <NotificationCard
      key={notification.id}
      notification={notification}
      findText={findText}
      dismiss={store.dismiss}
    />
  );
  const banners = shown.filter((notification) => !isToast(notification.kind));
  const toasts = shown.filter((notification) => isToast(notification.kind));
  return (
    <>
      {banners.length > 0 && <div className="rbs-banners">{banners.map(draw)}</div>}
      <div className="rbs-toast-layer">
        {toasts.length > 0 && <div className="rbs-toasts">{toasts.map(draw)}</div>}
      </div>
    </>
  );
}
