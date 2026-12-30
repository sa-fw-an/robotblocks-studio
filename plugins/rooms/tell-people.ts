import { answerAsker } from './host-actions';
import type { Member } from './read-people';
import type { RoomState } from './room-state';
import type { ShownAsker } from './tell-apart';

// Someone who reloads the page leaves and joins again within this time.
const BACK_SOON_MS = 5000;

/** Whether the person can see the tool. A minimized one is still on the page, but nobody can use it. */
export function isToolOpen({ view }: RoomState): boolean {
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

// The open tool lists who is here, and a notification would lie over it.
function tellMove(state: RoomState, words: string, name: string): void {
  if (isToolOpen(state)) state.api.announce(words, 'polite', { name });
  else state.api.notify(words, { values: { name } });
}

function tellWhoCame(state: RoomState, { name }: Member): void {
  // The host who just let them in knows.
  if (state.letIn.delete(name)) state.api.announce('someoneJoined', 'polite', { name });
  else if (!state.leaving.has(name)) tellMove(state, 'someoneJoined', name);
}

function isHere({ shown }: RoomState, name: string): boolean {
  return shown.kind === 'in' && shown.members.some((member) => member.name === name);
}

function tellWhoLeft(state: RoomState, { name }: Member): void {
  clearTimeout(state.leaving.get(name));
  const timer = setTimeout(() => {
    state.leaving.delete(name);
    if (!isHere(state, name)) tellMove(state, 'someoneLeft', name);
  }, BACK_SOON_MS);
  state.leaving.set(name, timer);
}

/** Says nothing more about people who left, because this app has left too. */
export function forgetWhoLeft({ leaving }: RoomState): void {
  for (const timer of leaving.values()) clearTimeout(timer);
  leaving.clear();
}

/** Says who came and who left. The first list only says who is there, so it stays quiet. */
export function tellWhoMoved(state: RoomState, now: readonly Member[]): void {
  if (state.shown.kind !== 'in' || state.shown.members.length === 0) return;
  const { members: before, me } = state.shown;
  const came = now.filter(
    ({ member }) => member !== me && !before.some((old) => old.member === member),
  );
  for (const person of came) tellWhoCame(state, person);
  const gone = before.filter((old) => !now.some(({ member }) => member === old.member));
  for (const person of gone) tellWhoLeft(state, person);
}

function isWaiting({ shown }: RoomState, waiting: string): boolean {
  return shown.kind === 'in' && shown.askers.some((asker) => asker.waiting === waiting);
}

// Aborts once this person was answered or stopped waiting, or this app is no longer the host.
function untilAnswered(state: RoomState, waiting: string): AbortSignal {
  const answered = new AbortController();
  const check = () => {
    if (isWaiting(state, waiting)) return;
    state.listeners.delete(check);
    answered.abort();
  };
  state.listeners.add(check);
  return answered.signal;
}

/** Tells the host who asks to come in, with a button to let them in when the tool's own is not in view. */
export function tellWhoAsks(state: RoomState, { waiting, label: name }: ShownAsker): void {
  // The tool draws the new row first.
  setTimeout(() => {
    if (!isWaiting(state, waiting)) return;
    if (isRowInView(state, waiting)) {
      state.api.announce('someoneAsks', 'polite', { name });
      return;
    }
    const letIn = () => void answerAsker(state, waiting, true);
    state.api.notify('someoneAsks', {
      values: { name },
      action: { label: 'letIn', act: letIn },
      until: untilAnswered(state, waiting),
    });
  });
}
