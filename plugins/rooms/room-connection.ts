// Adapted from the collaborative editing client on ProseMirror's website, MIT, see NOTICE.md.
import { startPlaceSender } from './place-sender';
import { readDoorPlace, readJoined, readStep } from './read-answers';
import type { Joined } from './read-answers';
import { readAsking, readPeople, readPlaces } from './read-people';
import { callRooms, leaveSeat, sendSteps, streamAddress } from './room-calls';
import { fetchFiles } from './room-files';
import { FIRST_RETRY_MS, closeStream, endLine, hasClosed } from './room-line';
import type { RoomLine } from './room-line';
import { MOST_STEPS_A_CALL, sendNext, sendSnapshotIfDue } from './send-steps';
import type { SendResult } from './send-steps';
import type { ServerAnswer } from '../server-check/services';
import { filesInProject } from './step-parts';
import { takeArrived } from './take-steps';

// The server pings every 25 seconds, so a minute of quiet means the stream is gone.
const QUIET_LIMIT_MS = 60_000;
// After a lost stream each try waits twice as long as the one before, up to this.
const LONGEST_RETRY_MS = 15_000;
// An app that keeps getting out of step can't work in this room, like one of another version.
const MOST_RESTARTS = 3;

function setLive(line: RoomLine, isLive: boolean): void {
  if (line.isLive === isLive) return;
  line.isLive = isLive;
  line.events.onLive(isLive);
}

// The stream is tried again later, slower each time. Edits made meanwhile wait in the shared project.
function loseLine(line: RoomLine): void {
  if (line.isClosed) return;
  closeStream(line);
  setLive(line, false);
  line.retryTimer = setTimeout(() => void openAgain(line), line.retryMs);
  line.retryMs = Math.min(line.retryMs * 2, LONGEST_RETRY_MS);
}

// The browser never says why a stream didn't open, so this asks first whether the place in the room is still good.
async function openAgain(line: RoomLine): Promise<void> {
  const check = await sendSteps(line.server, line.seat, 0, []);
  if (hasClosed(line)) return;
  if (check.isOk) openStream(line);
  else if (check.error === 'forbidden') await joinAgain(line, false);
  else if (check.error === 'no-room') endLine(line);
  else loseLine(line);
}

// Starts the project again from the server's one. Edits that never went out are lost, and the learner hears so.
// Throws when this app can't open the room's project.
async function startAgainFrom(line: RoomLine, joined: Joined): Promise<void> {
  await fetchFiles(line, line.seat, filesInProject(joined.project));
  if (hasClosed(line)) return;
  if (line.shared.waiting().length > 0) line.events.onDropped();
  const onWaiting = () => void sendWaiting(line);
  const { seq, project: agreedText } = joined;
  line.shared = line.api.sharing.start({ seq, agreedText, onWaiting });
  // The steps this app made before are news to the project it just took over.
  line.myIds = new Set([joined.member]);
  line.snapshotSeq = seq;
}

function takeSeat(line: RoomLine, { member, key, pass }: Joined): void {
  line.seat = { room: line.seat.room, member, key, pass };
  line.myIds.add(member);
  line.places.startAgain();
  line.events.onSeat(line.seat);
}

// Why this app can't come back into the room, or undefined when it can or may try again.
// The pass is good until the host removes the person, so a room that asks for more has removed this one.
function whyNoWayBack(answer: ServerAnswer): string | undefined {
  if (answer.isOk) return readDoorPlace(answer.value) && 'problems.removed';
  if (answer.error === 'password-needed') return 'problems.removed';
  return answer.error === 'no-room' ? 'problems.ended' : undefined;
}

// Takes a new place in the room. The server keeps only the steps after its project, so an app behind that starts again too.
async function joinAgain(line: RoomLine, isOutOfStep: boolean): Promise<void> {
  closeStream(line);
  // The old place goes first, so it doesn't count toward the most people a room may have.
  leaveSeat(line.server, line.seat);
  const { room, pass } = line.seat;
  const answer = await callRooms(line.server, `/${room}/join`, { name: line.name, pass });
  if (hasClosed(line)) return;
  const problem = whyNoWayBack(answer);
  if (problem !== undefined) {
    endLine(line, problem);
    return;
  }
  const joined = answer.isOk ? readJoined(answer.value) : undefined;
  if (joined === undefined) {
    loseLine(line);
    return;
  }
  takeSeat(line, joined);
  try {
    if (isOutOfStep || joined.seq > line.shared.seq()) await startAgainFrom(line, joined);
  } catch {
    // The room's project is damaged, or from a newer version of the app.
    leaveSeat(line.server, line.seat);
    endLine(line);
    return;
  }
  if (!hasClosed(line)) openStream(line);
}

async function handleRefusal(line: RoomLine, result: SendResult): Promise<void> {
  if (result === 'no-room') endLine(line);
  else if (result === 'forbidden') await joinAgain(line, false);
  else if (result === 'failed') loseLine(line);
}

/** Sends the steps made here, one call at a time, until none wait. */
export async function sendWaiting(line: RoomLine): Promise<void> {
  if (line.isSending || !line.isLive || line.shared.waiting().length === 0) return;
  line.isSending = true;
  let result = await sendNext(line);
  while (result === 'again' && !hasClosed(line)) result = await sendNext(line);
  if (hasClosed(line)) return;
  // The sent steps have yet to come back on the stream: `takeAndSend` sends the next ones then.
  if (result === 'sent' && line.shared.seq() < line.sentUntil) return;
  line.isSending = false;
  if (result === 'sent') await sendWaiting(line);
  else await handleRefusal(line, result);
}

async function takeAndSend(line: RoomLine): Promise<void> {
  const isInStep = await takeArrived(line);
  if (hasClosed(line)) return;
  if (!isInStep) {
    line.restarts += 1;
    if (line.restarts > MOST_RESTARTS) endLine(line);
    else await joinAgain(line, true);
    return;
  }
  if (line.shared.seq() >= line.sentUntil) line.isSending = false;
  void sendWaiting(line);
  void sendSnapshotIfDue(line);
}

function waitForQuiet(line: RoomLine): void {
  clearTimeout(line.quietTimer);
  line.quietTimer = setTimeout(() => {
    loseLine(line);
  }, QUIET_LIMIT_MS);
}

function readData(event: MessageEvent): unknown {
  try {
    return typeof event.data === 'string' ? JSON.parse(event.data) : undefined;
  } catch {
    // Broken JSON reads as an event with nothing in it.
    return undefined;
  }
}

function hearStream(line: RoomLine, stream: EventSource): void {
  const hear = (name: string, act: (data: unknown) => void) => {
    stream.addEventListener(name, (event) => {
      if (line.stream !== stream) return;
      waitForQuiet(line);
      act(readData(event));
    });
  };
  hear('step', (data) => {
    const step = readStep(data);
    if (step === undefined) return;
    line.arrived.push(step);
    void takeAndSend(line);
  });
  hear('members', (data) => {
    const people = readPeople(data);
    line.members = people.members;
    line.events.onPeople(people);
    line.places.sendIfNew();
  });
  hear('asking', (data) => {
    line.events.onAsking(readAsking(data));
  });
  hear('places', (data) => {
    line.events.onPlaces(readPlaces(data));
  });
  hear('removed', () => {
    endLine(line, 'problems.removed');
  });
  hear('restart', () => void joinAgain(line, false));
  hear('ended', () => {
    endLine(line);
  });
  hear('ping', () => undefined);
}

function openStream(line: RoomLine): void {
  closeStream(line);
  line.arrived = [];
  const stream = new EventSource(streamAddress(line.address, line.seat, line.shared.seq()));
  line.stream = stream;
  waitForQuiet(line);
  hearStream(line, stream);
  stream.addEventListener('open', () => {
    if (line.stream !== stream) return;
    // With steps waiting, only a send that works ends the slower tries: it may be the sending that fails.
    if (line.shared.waiting().length === 0) line.retryMs = FIRST_RETRY_MS;
    // Steps sent just before the stream was lost may go out twice: the server knows them by their ids.
    line.isSending = false;
    setLive(line, true);
    void sendWaiting(line);
  });
  stream.addEventListener('error', () => {
    if (line.stream === stream) loseLine(line);
  });
}

type RoomToOpen = Pick<
  RoomLine,
  'api' | 'server' | 'address' | 'name' | 'events' | 'seat' | 'shared'
>;

/** Opens a room this app has a place in, and keeps the shared project in step with the others. */
export function openRoom(room: RoomToOpen): RoomLine {
  const line: RoomLine = {
    ...room,
    myIds: new Set([room.seat.member]),
    members: [],
    places: startPlaceSender(room.api, () => line),
    isLive: false,
    isClosed: false,
    arrived: [],
    isTaking: false,
    isSending: false,
    sentUntil: 0,
    mostStepsACall: MOST_STEPS_A_CALL,
    snapshotSeq: room.shared.seq(),
    restarts: 0,
    stream: undefined,
    quietTimer: undefined,
    retryTimer: undefined,
    retryMs: FIRST_RETRY_MS,
  };
  openStream(line);
  return line;
}
