import { useCallback, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import type { Announcer } from './announcer';

// Hidden from the eye but still read by screen readers.
const SCREEN_READER_ONLY: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
};

/** The one polite and one assertive live region for the whole app. Mount it once. */
export function LiveRegions({ announcer }: { announcer: Announcer }) {
  const subscribe = useCallback(
    (listener: () => void) => announcer.subscribe(listener),
    [announcer],
  );
  const read = useCallback(() => announcer.read(), [announcer]);
  const announcements = useSyncExternalStore(subscribe, read);
  return (
    <div style={SCREEN_READER_ONLY} data-works-behind-dialog>
      <div role="status" aria-live="polite" aria-atomic="true">
        {announcements.polite}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true">
        {announcements.assertive}
      </div>
    </div>
  );
}
