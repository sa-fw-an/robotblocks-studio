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
};

const ADDRESS = 'http://rooms.test';

/** A stand-in for the server's rooms, with one room. It numbers steps and sends them to every open stream, as the real one does. */
export class FakeRooms {
  room = 'room-code-1234567';
  steps: FakeStep[] = [];
  members: { member: string; name: string }[] = [];
  calls: string[] = [];
  // A test sets this to make every call of one route give an error.
  refused: { path: string; error: string } | undefined;
  project = '';
  // True when the app's connection to the server is open before the plugins start.
  isFoundAtOnce = false;
  private streams = new Set<FakeStream>();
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

  private open(stream: FakeStream): void {
    this.streams.add(stream);
    stream.dispatchEvent(new Event('open'));
    this.tellMembers();
    for (const step of this.steps) if (step.seq > stream.after) stream.say('step', step);
  }

  private sayAll(name: string, data: object): void {
    for (const stream of this.streams) stream.say(name, data);
  }

  private tellMembers(): void {
    this.sayAll('members', { members: this.members });
  }

  private addMember(name: string): { member: string; key: string } {
    this.madeMembers += 1;
    const member = `member${String(this.madeMembers)}`;
    this.members.push({ member, name });
    this.tellMembers();
    return { member, key: 'secret' };
  }

  private answer(path: string, request: ServerRequest): ServerAnswer {
    const route = path.split('/').at(-1) ?? '';
    this.calls.push(route);
    if (this.refused?.path === route) return { isOk: false, error: this.refused.error };
    const body = (request.body ?? {}) as FakeBody;
    const name = body.name ?? '';
    if (route === 'rooms') {
      this.project = body.project ?? '';
      return { isOk: true, value: { room: this.room, ...this.addMember(name), seq: 0 } };
    }
    if (route === 'join') {
      return { isOk: true, value: { ...this.addMember(name), seq: 0, project: this.project } };
    }
    return route === 'leave' ? this.leave(body) : this.number(body);
  }

  private leave(body: FakeBody): ServerAnswer {
    this.members = this.members.filter(({ member }) => member !== body.member);
    this.tellMembers();
    return { isOk: true, value: { ok: true } };
  }

  private number({ member = '', after = 0, steps = [] }: FakeBody): ServerAnswer {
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
  private readonly onClose: (stream: FakeStream) => void;

  constructor(address: string, onClose: (stream: FakeStream) => void) {
    super();
    this.after = Number(new URL(address).searchParams.get('after'));
    this.onClose = onClose;
  }

  say(name: string, data: object): void {
    this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }));
  }

  close(): void {
    this.onClose(this);
  }
}
