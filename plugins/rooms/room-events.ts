import { drawPeople } from './draw-people';
import { answerAsker } from './host-actions';
import { giveColors } from './person-colors';
import type { Seat } from './read-answers';
import type { Asker, Member, Places, RoomPeople } from './read-people';
import type { RoomEvents } from './room-line';
import { show } from './room-state';
import type { RoomShown, RoomState } from './room-state';

function change(state: RoomState, part: Partial<Extract<RoomShown, { kind: 'in' }>>): void {
  if (state.shown.kind === 'in') show(state, { ...state.shown, ...part });
}

// Says who came and who left. The first list only says who is there, so it stays quiet.
function tellWhoMoved(state: RoomState, now: readonly Member[]): void {
  if (state.shown.kind !== 'in' || state.shown.members.length === 0) return;
  const { members: before, me } = state.shown;
  const isNew = now.some(
    ({ member }) => member !== me && !before.some((old) => old.member === member),
  );
  const isGone = before.some((old) => !now.some(({ member }) => member === old.member));
  if (isNew) state.api.notify('someoneJoined');
  else if (isGone) state.api.announce('someoneLeft');
}

function takePeople(state: RoomState, { members, host, access }: RoomPeople): void {
  if (state.shown.kind !== 'in') return;
  tellWhoMoved(state, members);
  // Only the host hears who asks, so a new host's list comes right after this.
  const askers = host === state.shown.me ? state.shown.askers : [];
  change(state, { members: giveColors(state.shown.members, members), host, access, askers });
  drawPeople(state);
}

// A notification for each new person at the door, so the host can let them in with the tool closed.
function takeAskers(state: RoomState, askers: readonly Asker[]): void {
  if (state.shown.kind !== 'in') return;
  const { askers: before } = state.shown;
  change(state, { askers });
  for (const { waiting, name } of askers) {
    if (before.some((asker) => asker.waiting === waiting)) continue;
    const letIn = () => void answerAsker(state, waiting, true);
    state.api.notify('someoneAsks', { values: { name }, action: { label: 'letIn', act: letIn } });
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

/** What the open room tells the tool, the workspace and the learner. */
export function makeRoomEvents(
  state: RoomState,
  remember: (seat: Seat) => void,
  onEnd: (problem: string) => void,
): RoomEvents {
  const { api } = state;
  return {
    onLive: (isLive) => {
      change(state, { isLive });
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
      remember(seat);
    },
    onEnd,
  };
}
