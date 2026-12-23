import { rememberIsHidingPeople } from './remembered';
import { show } from './room-state';
import type { RoomState } from './room-state';

/** Draws the others in the workspace, where they are now. Nobody while this person chose not to see them. */
export function drawPeople({ api, shown, places, isHidingPeople }: RoomState): void {
  if (shown.kind !== 'in') return;
  const others = shown.members.filter(({ member }) => member !== shown.me && !isHidingPeople);
  api.sharing.showPeople(
    others.map(({ member, name, color }) => ({
      id: member,
      name,
      color,
      place: places[member] ?? null,
    })),
  );
}

/** Shows or hides where the others are, and keeps the choice in this browser. */
export function setHidingPeople(state: RoomState, isHiding: boolean): void {
  state.isHidingPeople = isHiding;
  rememberIsHidingPeople(isHiding);
  drawPeople(state);
  show(state, { ...state.shown });
}
