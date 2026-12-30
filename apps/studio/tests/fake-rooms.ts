import type {
  ServerAnswer,
  ServerCheckService,
  ServerRequest,
} from '../../../plugins/server-check/services';

type FakeStep = { seq: number; from: string; id: string; step: unknown };
type FakeBody = {
  member?: string;
  name?: string;
  project?: string;
  after?: number;
  steps?: { id: string; step: unknown }[];
  access?: string;
  password?: string;
  pass?: string;
  place?: unknown;
  waiting?: string;
  isLetIn?: boolean;
  who?: string;
};

const ADDRESS = 'http://rooms.test';

/** A stand-in for the server's rooms, with one room. It numbers steps and sends them to every open stream, as the real one does. */
export class FakeRooms {
  room = 'room-code-1234567';
  steps: FakeStep[] = [];
  members: { member: string; name: string; color: number }[] = [];
  calls: string[] = [];
  access = 'open';
  password = '';
  waiting: { waiting: string; name: string }[] = [];
  // Every place sent, with who sent it.
  places: { from: string; place: unknown }[] = [];
  // A test sets this to make every call of one route give an error.
  refused: { path: string; error: string } | undefined;
  project = '';
  // How many steps `project` holds.
  projectSeq = 0;
  // True when the app's connection to the server is open before the plugins start.
  isFoundAtOnce = false;
  private streams = new Set<FakeStream>();
  private passes = new Map<string, string>();
  private endedPasses: string[] = [];
  // What each person at the door was told, for a stream they open again.
  private doorAnswers = new Map<string, [string, object]>();
  private madeMembers = 0;

  readonly service: ServerCheckService = {
    checkFeature: () => Promise.resolve({ isOn: true, address: ADDRESS }),
    watchFeature: (_feature, show) => {
      if (this.isFoundAtOnce) show({ isOn: true, address: ADDRESS });
      // Most often the server is found only after the base has started.
      else setTimeout(show, 0, { isOn: true, address: ADDRESS });
      return () => undefined;
    },
    whyOff: (reason) => reason,
    call: (path, request) => Promise.resolve(this.answer(path, request)),
  };

  // The stream class the page would have, made to read this room.
  streamClass(): typeof EventSource {
    const open = (stream: FakeStream) => {
      this.open(stream);
    };
    const close = (stream: FakeStream) => this.streams.delete(stream);
    class RoomStream extends FakeStream {
      constructor(address: string) {
        super(address, close);
        queueMicrotask(() => {
          open(this);
        });
      }
    }
    // Only the parts the rooms plugin uses are here.
    return RoomStream as unknown as typeof EventSource;
  }

  // One more step from someone outside the test, with the next number.
  addStep(step: unknown): void {
    this.number({ member: 'stranger', after: this.steps.length, steps: [{ id: 'x', step }] });
  }

  // Every stream breaks, as when the network goes away.
  loseStreams(): void {
    for (const stream of [...this.streams]) stream.dispatchEvent(new Event('error'));
  }

  // The people at the door hear nothing more, and their browsers do not notice.
  silenceDoor(): void {
    for (const stream of [...this.streams]) if (stream.waiting !== '') this.streams.delete(stream);
  }

  private open(stream: FakeStream): void {
    this.streams.add(stream);
    stream.dispatchEvent(new Event('open'));
    const answer = this.doorAnswers.get(stream.waiting);
    if (answer !== undefined) stream.say(...answer);
    if (stream.waiting !== '') return;
    this.tellMembers();
    for (const step of this.steps) if (step.seq > stream.after) stream.say('step', step);
  }

  private sayAll(name: string, data: object): void {
    for (const stream of this.streams) if (stream.waiting === '') stream.say(name, data);
  }

  private sayTo(id: string, name: string, data: object): void {
    for (const stream of this.streams) {
      if (stream.member === id || stream.waiting === id) stream.say(name, data);
    }
  }

  // The one here longest is the host.
  private tellMembers(): void {
    const host = this.members[0]?.member ?? '';
    this.sayAll('members', { members: this.members, host, access: this.access });
    this.sayTo(host, 'asking', { waiting: this.waiting });
  }

  private addMember(name: string): { member: string; key: string; pass: string } {
    this.madeMembers += 1;
    const member = `member${String(this.madeMembers)}`;
    // Not in the order people came, so a test sees that the colour is the server's.
    this.members.push({ member, name, color: 7 - this.madeMembers });
    this.tellMembers();
    const pass = `pass of ${member}`;
    this.passes.set(member, pass);
    return { member, key: 'secret', pass };
  }

  private answer(path: string, request: ServerRequest): ServerAnswer {
    const route = path.split('/').at(-1) ?? '';
    this.calls.push(route);
    if (this.refused?.path === route) return { isOk: false, error: this.refused.error };
    const body = (request.body ?? {}) as FakeBody;
    const name = body.name ?? '';
    if (route === 'rooms') {
      this.project = body.project ?? '';
      this.setEntry(body);
      return { isOk: true, value: { room: this.room, ...this.addMember(name), seq: 0 } };
    }
    if (route === 'join') {
      const refusal = this.refuse(body);
      if (refusal !== undefined) return refusal;
      const { project, projectSeq: seq } = this;
      return { isOk: true, value: { ...this.addMember(name), seq, project } };
    }
    return this.answerMember(route, body);
  }

  private setEntry({ access = 'open', password = '' }: FakeBody): void {
    this.access = access;
    this.password = password;
  }

  // What someone hears who may not come in right away.
  private refuse({ name = '', pass, password }: FakeBody): ServerAnswer | undefined {
    if (pass !== undefined && this.endedPasses.includes(pass)) {
      return { isOk: false, error: 'pass-ended' };
    }
    if (pass !== undefined && [...this.passes.values()].includes(pass)) return undefined;
    if (this.access === 'ask') {
      const waiting = `waiting${String(this.waiting.length + 1)}`;
      this.waiting.push({ waiting, name });
      this.tellMembers();
      return { isOk: true, value: { waiting, key: 'secret' } };
    }
    if (this.access === 'open' || password === this.password) return undefined;
    const error = password === undefined ? 'password-needed' : 'wrong-password';
    return { isOk: false, error };
  }

  private answerMember(route: string, body: FakeBody): ServerAnswer {
    if (route === 'leave') return this.leave(body);
    if (route === 'place') this.places.push({ from: body.member ?? '', place: body.place });
    else if (route === 'answer') this.answerAsker(body);
    else if (route === 'stop-waiting') this.stopWaiting(body);
    else if (route === 'access') this.setEntry(body);
    else if (route === 'remove') this.remove(body.who ?? '');
    else return this.number(body);
    if (route === 'access') this.tellMembers();
    return { isOk: true, value: {} };
  }

  private answerAsker({ waiting = '', isLetIn = false }: FakeBody): void {
    this.waiting = this.waiting.filter((asker) => asker.waiting !== waiting);
    const pass = `pass of ${waiting}`;
    if (isLetIn) this.passes.set(waiting, pass);
    const answer: [string, object] = isLetIn ? ['let-in', { pass }] : ['turned-away', {}];
    this.doorAnswers.set(waiting, answer);
    this.sayTo(waiting, ...answer);
    this.tellMembers();
  }

  private stopWaiting({ waiting }: FakeBody): void {
    this.waiting = this.waiting.filter((asker) => asker.waiting !== waiting);
    this.tellMembers();
  }

  private remove(who: string): void {
    this.endedPasses.push(this.passes.get(who) ?? '');
    this.passes.delete(who);
    this.sayTo(who, 'removed', {});
    this.leave({ member: who });
  }

  /** Tells one member where others are, as the real server does. */
  tellPlaces(to: string, places: object): void {
    this.sayTo(to, 'places', { places });
  }

  private leave(body: FakeBody): ServerAnswer {
    this.members = this.members.filter(({ member }) => member !== body.member);
    this.tellMembers();
    return { isOk: true, value: { ok: true } };
  }

  private number({ member = '', after = 0, steps = [] }: FakeBody): ServerAnswer {
    if (!this.members.some((known) => known.member === member) && member !== 'stranger') {
      return { isOk: false, error: 'forbidden' };
    }
    if (steps.length === 0) return { isOk: true, value: { seq: this.steps.length } };
    if (after < this.steps.length) return { isOk: false, error: 'behind' };
    for (const { id, step } of steps) {
      const numbered = { seq: this.steps.length + 1, from: member, id, step };
      this.steps.push(numbered);
      this.sayAll('step', numbered);
    }
    return { isOk: true, value: { seq: this.steps.length } };
  }
}

class FakeStream extends EventTarget {
  readonly after: number;
  readonly member: string;
  readonly waiting: string;
  private readonly onClose: (stream: FakeStream) => void;

  constructor(address: string, onClose: (stream: FakeStream) => void) {
    super();
    const query = new URL(address).searchParams;
    this.after = Number(query.get('after'));
    this.member = query.get('member') ?? '';
    this.waiting = query.get('waiting') ?? '';
    this.onClose = onClose;
  }

  say(name: string, data: object): void {
    this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }));
  }

  close(): void {
    this.onClose(this);
  }
}
