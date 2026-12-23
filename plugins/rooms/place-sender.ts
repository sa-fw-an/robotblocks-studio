import type { PluginApi, WorkspacePlace } from '@rbs/plugin-api';
import { sendPlace } from './room-calls';
import type { RoomLine } from './room-line';

const SEND_EVERY_MS = 120;
// The server's own limit.
const MOST_BLOCKS = 20;
const NOWHERE = 'null';

/** Tells the others where this app's own pointer and selection are. */
export type PlaceSender = {
  /** Sends the place if the others don't have it yet. */
  sendIfNew: () => void;
  /** This app has a new place in the room, about which nobody knows anything yet. */
  startAgain: () => void;
  stop: () => void;
};

// Plugins also start in Node for tests, where there is no page.
function isPageHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

function hearPageHidden(act: () => void): () => void {
  if (typeof document === 'undefined') return () => undefined;
  document.addEventListener('visibilitychange', act);
  return () => {
    document.removeEventListener('visibilitychange', act);
  };
}

/** Starts watching this app's place. It goes out only while somebody else is in the room, and only when it changed. */
export function startPlaceSender(api: PluginApi, findLine: () => RoomLine): PlaceSender {
  let mine: WorkspacePlace | null = null;
  // The place sent last, as text.
  let sent = NOWHERE;
  let isWaiting = false;

  function sendIfNew(): void {
    const line = findLine();
    if (isWaiting || line.isClosed || !line.isLive || line.members.length < 2) return;
    const place = isPageHidden() ? null : mine;
    const text = JSON.stringify(place);
    if (text === sent) return;
    sent = text;
    isWaiting = true;
    const pause = new Promise((resolve) => setTimeout(resolve, SEND_EVERY_MS));
    // One call at a time, so an older place can't arrive after a newer one. A call that fails is not tried again.
    void Promise.all([sendPlace(line.server, line.seat, place), pause]).then(() => {
      isWaiting = false;
      sendIfNew();
    });
  }

  const stopWatching = api.sharing.watchPlace((place) => {
    mine = place && { ...place, blocks: place.blocks.slice(0, MOST_BLOCKS) };
    sendIfNew();
  });
  const stopHearing = hearPageHidden(sendIfNew);
  return {
    sendIfNew,
    startAgain: () => {
      sent = NOWHERE;
    },
    stop: () => {
      stopWatching();
      stopHearing();
    },
  };
}
