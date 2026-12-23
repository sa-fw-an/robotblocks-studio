import { answerAsker } from './host-actions';
import type { Asker, Member } from './read-people';
import type { RoomState } from './room-state';

// A minimized tool is still on the page, but nobody can use it.
function isToolOpen({ view }: RoomState): boolean {
  if (view === undefined || view.closest('[inert]') !== null) return false;
  return view.checkVisibility();
}

// False too when the tool is scrolled away from the row, or another window lies over it.
function isRowInView({ view }: RoomState, waiting: string): boolean {
  const row = view?.querySelector(`[data-waiting="${CSS.escape(waiting)}"]`);
  if (row === null || row === undefined) return false;
  const { left, top, width, height } = row.getBoundingClientRect();
  return row.contains(document.elementFromPoint(left + width / 2, top + height / 2));
}

function tellWhoCame(state: RoomState, { name }: Member): void {
  // The host who just let them in knows, and the open tool lists them. A notification would lie over the tool.
  const isExpected = state.letIn.delete(name);
  if (isExpected || isToolOpen(state)) state.api.announce('someoneJoined', 'polite', { name });
  else state.api.notify('someoneJoined', { values: { name } });
}

/** Says who came, or that someone left. The first list only says who is there, so it stays quiet. */
export function tellWhoMoved(state: RoomState, now: readonly Member[]): void {
  if (state.shown.kind !== 'in' || state.shown.members.length === 0) return;
  const { members: before, me } = state.shown;
  const came = now.filter(
    ({ member }) => member !== me && !before.some((old) => old.member === member),
  );
  for (const person of came) tellWhoCame(state, person);
  const isGone = before.some((old) => !now.some(({ member }) => member === old.member));
  if (came.length === 0 && isGone) state.api.announce('someoneLeft');
}

/** Tells the host who asks to come in, with a button to let them in when the tool's own is not in view. */
export function tellWhoAsks(state: RoomState, { waiting, name }: Asker): void {
  // The tool draws the new row first.
  setTimeout(() => {
    if (isRowInView(state, waiting)) {
      state.api.announce('someoneAsks', 'polite', { name });
      return;
    }
    const letIn = () => void answerAsker(state, waiting, true);
    state.api.notify('someoneAsks', { values: { name }, action: { label: 'letIn', act: letIn } });
  });
}
