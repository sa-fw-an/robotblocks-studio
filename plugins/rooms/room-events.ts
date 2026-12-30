import { drawPeople } from './draw-people';
import type { Asker, Places, RoomPeople } from './read-people';
import type { RoomEvents } from './room-line';
import { show } from './room-state';
import type { RoomShown, RoomState } from './room-state';
import { tellApart } from './tell-apart';
import { forgetWhoLeft, tellWhoAsks, tellWhoMoved } from './tell-people';

// A break in the connection shorter than this needs no words.
const SHORT_BREAK_MS = 4000;

function change(state: RoomState, part: Partial<Extract<RoomShown, { kind: 'in' }>>): void {
  if (state.shown.kind === 'in') show(state, { ...state.shown, ...part });
}

function takePeople(state: RoomState, { members, host, access }: RoomPeople): void {
  if (state.shown.kind !== 'in') return;
  tellWhoMoved(state, members);
  // Only the host hears who asks, so a new host's list comes right after this.
  const askers = host === state.shown.me ? state.shown.askers : [];
  change(state, { members, host, access, askers });
  drawPeople(state);
}

function takeAskers(state: RoomState, waiting: readonly Asker[]): void {
  if (state.shown.kind !== 'in') return;
  const { askers: before } = state.shown;
  const askers = tellApart(waiting, before);
  change(state, { askers });
  for (const asker of askers) {
    if (!before.some((old) => old.waiting === asker.waiting)) tellWhoAsks(state, asker);
  }
}

function takePlaces(state: RoomState, moved: Places): void {
  if (state.shown.kind !== 'in') return;
  state.places = { ...state.places, ...moved };
  drawPeople(state);
  const { blocks } = state.shown;
  const selected = Object.entries(moved).flatMap(([member, place]) => {
    const block = place?.blocks[0];
    return block === undefined || blocks[member] === block ? [] : [[member, block] as const];
  });
  // Pointers move all the time, and the tool shows only the blocks.
  if (selected.length > 0)
    change(state, { blocks: { ...blocks, ...Object.fromEntries(selected) } });
}

type ConnectionNotice = Pick<RoomEvents, 'onLive' | 'onClose'>;

// Says that the connection is lost once it stays lost, and then when it is back. A short break goes by quietly.
function tellConnection({ api }: RoomState): ConnectionNotice {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lost: AbortController | undefined;
  const tellLost = () => {
    lost = new AbortController();
    api.notify('lost', { kind: 'warning', until: lost.signal });
  };
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
    lost?.abort();
    lost = undefined;
  };
  return {
    onLive: (isLive) => {
      if (!isLive) {
        timer ??= setTimeout(tellLost, SHORT_BREAK_MS);
        return;
      }
      if (lost !== undefined) api.notify('connectionBack', { kind: 'success' });
      stop();
    },
    onClose: stop,
  };
}

/** What the open room tells the tool, the workspace and the learner. */
export function makeRoomEvents(state: RoomState, onEnd: (problem: string) => void): RoomEvents {
  const { api } = state;
  const connection = tellConnection(state);
  return {
    onLive: (isLive) => {
      change(state, { isLive, isOpening: false });
      connection.onLive(isLive);
    },
    onPeople: (people) => {
      takePeople(state, people);
    },
    onAsking: (askers) => {
      takeAskers(state, askers);
    },
    onPlaces: (places) => {
      takePlaces(state, places);
    },
    onStep: (from, block) => {
      if (state.shown.kind !== 'in' || block === undefined) return;
      change(state, { blocks: { ...state.shown.blocks, [from]: block } });
    },
    onDropped: () => {
      api.notify('dropped', { kind: 'warning' });
    },
    onTooBig: () => {
      api.notify('tooBig', { kind: 'warning' });
    },
    onSeat: (seat) => {
      change(state, { me: seat.member });
    },
    onEnd,
    onClose: () => {
      connection.onClose();
      forgetWhoLeft(state);
    },
  };
}
