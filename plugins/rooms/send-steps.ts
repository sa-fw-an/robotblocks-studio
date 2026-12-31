import { readSeq } from './read-answers';
import { rememberRoom } from './remembered';
import { callRooms, sendSteps } from './room-calls';
import { filesIn, NO_SPACE_ERRORS, sendFiles } from './room-files';
import { FIRST_RETRY_MS } from './room-line';
import type { RoomLine } from './room-line';

/** The most steps in one call: the server's own limit. */
export const MOST_STEPS_A_CALL = 50;
// A new snapshot lets the server drop the steps before it, so joining stays quick.
const STEPS_A_SNAPSHOT = 200;

/** How sending went. `waits` means there is nothing to send now, or newer steps must come in first. */
export type SendResult = 'sent' | 'again' | 'waits' | 'failed' | 'forbidden' | 'no-room';

// A call that is too big is tried one step at a time. A step too big on its own goes, and the ones after it are tried.
function handleTooBig(line: RoomLine): SendResult {
  if (line.mostStepsACall > 1) {
    line.mostStepsACall = 1;
    return 'again';
  }
  const { dropped } = line.shared.dropFirstWaiting();
  rememberRoom(line);
  line.events.onTooBig();
  if (dropped > 0) line.events.onDropped();
  return 'again';
}

function handleError(line: RoomLine, error: string, sentAfter: number): SendResult {
  if (error === 'behind') return line.shared.seq() > sentAfter ? 'again' : 'waits';
  if (error === 'too-big' || error === 'bad-request') return handleTooBig(line);
  if (error === 'forbidden' || error === 'no-room') return error;
  // The server may be full of kept steps: a snapshot lets it drop them before the next try.
  if (error === 'too-many' || error === 'server-full') void sendSnapshot(line);
  return 'failed';
}

/** Sends the next waiting steps, with the files they add. */
export async function sendNext(line: RoomLine): Promise<SendResult> {
  const nextSteps = () => line.shared.waiting().slice(0, line.mostStepsACall);
  const problem = await sendFiles(line, line.seat, filesIn(nextSteps()));
  // A file the server has no space for shows as missing for the others. Any other problem is worth another try.
  if (problem !== undefined && NO_SPACE_ERRORS.includes(problem)) line.events.onTooBig();
  else if (problem !== undefined) return handleError(line, problem, line.shared.seq());
  // Read again: steps may have come in while the files went out.
  const steps = nextSteps();
  if (steps.length === 0) return 'waits';
  const after = line.shared.seq();
  const answer = await sendSteps(line.server, line.seat, after, steps);
  if (!answer.isOk) return handleError(line, answer.error, after);
  line.mostStepsACall = MOST_STEPS_A_CALL;
  line.retryMs = FIRST_RETRY_MS;
  line.sentUntil = readSeq(answer.value) ?? after + steps.length;
  return 'sent';
}

/** Now and then the member who has been here longest gives the server the project as it is, for people who join later. */
export async function sendSnapshotIfDue(line: RoomLine): Promise<void> {
  const isOldest = line.members[0]?.member === line.seat.member;
  if (isOldest && line.shared.seq() - line.snapshotSeq >= STEPS_A_SNAPSHOT)
    await sendSnapshot(line);
}

async function sendSnapshot(line: RoomLine): Promise<void> {
  const { room, member, key } = line.seat;
  const seq = line.shared.seq();
  if (seq <= line.snapshotSeq) return;
  line.snapshotSeq = seq;
  // When it fails, the next one goes out after as many steps again.
  await callRooms(line.server, `/${room}/snapshot`, {
    member,
    key,
    seq,
    project: line.shared.agreedText(),
  });
}
