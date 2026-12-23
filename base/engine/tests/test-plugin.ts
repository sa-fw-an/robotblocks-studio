import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, MayPause, PluginMemory, Signal } from '@rbs/plugin-api';

// A tiny plugin the engine has never seen, so the tests only use what any plugin could.
const testMemory: PluginMemory<{ mood: string; stack: string }, { total: number }> = {
  thread: (thread) => ({ mood: 'calm', stack: thread.stack }),
  shared: { total: 0 },
  copyFromStarter: ['mood'],
};

const name = { type: 'text', default: '' } as const;

function* runFoundStack(ctx: BlockCtx, top: BlockId): MayPause<Signal | undefined> {
  return yield* ctx.runStack(top);
}

// Helper generators nest a few deep per call, like a real plugin's `do` block.
function* findAndRunAction(ctx: BlockCtx, actionName: string): MayPause<Signal | undefined> {
  const action = ctx.findStacks('test.action').find((stack) => stack.slots.name === actionName);
  if (action === undefined) return ctx.fail('noAction', { name: actionName });
  return yield* runFoundStack(ctx, action.id);
}

const blocks = [
  defineBlock({ name: 'start', palette: 'test', shape: 'start', trigger: 'play', slots: { name } }),
  defineBlock({
    name: 'action',
    palette: 'test',
    shape: 'start',
    trigger: 'call',
    slots: { name },
  }),
  defineBlock({ name: 'tool', palette: 'test', shape: 'start', trigger: 'tool' }),
  defineBlock({ name: 'key', palette: 'test', shape: 'start', trigger: { on: 'test.keyPressed' } }),
  defineBlock({
    name: 'receive',
    palette: 'test',
    shape: 'start',
    slots: { name },
    trigger: { on: 'test.signal', matches: (slots, data) => slots.name === data },
  }),
  defineBlock({
    name: 'say',
    palette: 'test',
    shape: 'command',
    slots: { words: { type: 'anything', default: '' } },
    run(ctx, { words }) {
      ctx.send('test.said', words);
    },
  }),
  defineBlock({
    name: 'wait',
    palette: 'test',
    shape: 'command',
    slots: { seconds: { type: 'number', default: 1 } },
    *run(ctx, { seconds }) {
      yield* ctx.wait(seconds);
    },
  }),
  defineBlock({
    name: 'repeat',
    palette: 'test',
    shape: 'holder',
    mouths: ['do'],
    slots: { times: { type: 'number', default: 2, rules: { min: 0, whole: true } } },
    *run(ctx, { times }) {
      for (let i = 0; i < times; i++) {
        const signal: Signal | undefined = yield* ctx.runMouth('do');
        if (signal === 'break') break;
        if (signal !== undefined) return signal;
      }
      return undefined;
    },
  }),
  defineBlock({
    name: 'eachTwice',
    palette: 'test',
    shape: 'holder',
    mouths: ['do'],
    *run(ctx) {
      return yield* ctx.runMouth('do', { eachTimes: 2 });
    },
  }),
  defineBlock({
    name: 'backward',
    palette: 'test',
    shape: 'holder',
    mouths: ['do'],
    *run(ctx) {
      return yield* ctx.runMouth('do', { reverse: true });
    },
  }),
  defineBlock({
    name: 'forever',
    palette: 'test',
    shape: 'end',
    mouths: ['do'],
    *run(ctx) {
      for (;;) {
        const signal: Signal | undefined = yield* ctx.runMouth('do');
        if (signal === 'break') return undefined;
        if (signal !== undefined) return signal;
      }
    },
  }),
  defineBlock({
    name: 'stop',
    palette: 'test',
    shape: 'end',
    run() {
      return 'break';
    },
  }),
  defineBlock({
    name: 'call',
    palette: 'test',
    shape: 'command',
    slots: { name },
    *run(ctx, slots) {
      const found = ctx
        .findStacks('test.action')
        .filter((stack) => stack.slots.name === slots.name);
      const action = found[0];
      if (action === undefined) return ctx.fail('noAction', { name: slots.name });
      yield* ctx.runStack(action.id);
      return undefined;
    },
  }),
  defineBlock({
    name: 'callThroughHelpers',
    palette: 'test',
    shape: 'command',
    slots: { name },
    *run(ctx, slots) {
      yield* findAndRunAction(ctx, slots.name);
    },
  }),
  defineBlock({
    name: 'signal',
    palette: 'test',
    shape: 'command',
    slots: { name },
    run(ctx, slots) {
      ctx.trigger('test.signal', slots.name);
    },
  }),
  defineBlock({
    name: 'signalAndWait',
    palette: 'test',
    shape: 'command',
    slots: { name },
    *run(ctx, slots) {
      yield* ctx.waitForThreads(ctx.trigger('test.signal', slots.name));
    },
  }),
  defineBlock({
    name: 'startHelper',
    palette: 'test',
    shape: 'command',
    slots: { top: { type: 'text', default: '' } },
    run(ctx, { top }) {
      ctx.startThread(top, { helper: true });
    },
  }),
  defineBlock({
    name: 'startStack',
    palette: 'test',
    shape: 'command',
    slots: { top: { type: 'text', default: '' } },
    run(ctx, { top }) {
      ctx.send('test.said', ctx.startThread(top));
    },
  }),
  defineBlock({
    name: 'startFor',
    palette: 'test',
    shape: 'command',
    slots: { top: { type: 'text', default: '' }, home: { type: 'text', default: '' } },
    run(ctx, { top, home }) {
      ctx.startThread(top, { home });
    },
  }),
  defineBlock({
    name: 'sayHome',
    palette: 'test',
    shape: 'command',
    run(ctx) {
      ctx.send('test.said', ctx.thread.home);
    },
  }),
  defineBlock({
    name: 'setMood',
    palette: 'test',
    shape: 'command',
    slots: { mood: { type: 'text', default: 'happy' } },
    run(ctx, { mood }) {
      ctx.memory(testMemory).mood = mood;
    },
  }),
  defineBlock({
    name: 'sayMemory',
    palette: 'test',
    shape: 'command',
    run(ctx) {
      ctx.send('test.said', ctx.memory(testMemory));
    },
  }),
  defineBlock({
    name: 'addToTotal',
    palette: 'test',
    shape: 'command',
    run(ctx) {
      const shared = ctx.sharedMemory(testMemory);
      shared.total += 1;
      ctx.send('test.said', shared.total);
    },
  }),
  defineBlock({
    name: 'fail',
    palette: 'test',
    shape: 'command',
    run(ctx) {
      ctx.fail('testFailed', { why: 'asked to' });
    },
  }),
  defineBlock({
    name: 'crash',
    palette: 'test',
    shape: 'command',
    run() {
      throw new Error('broken on purpose');
    },
  }),
  defineBlock({
    name: 'overflow',
    palette: 'test',
    shape: 'command',
    run() {
      throw new RangeError('Maximum call stack size exceeded');
    },
  }),
  defineBlock({
    name: 'badRepeat',
    palette: 'test',
    shape: 'command',
    run(ctx) {
      ctx.send('test.said', 'x'.repeat(-1));
    },
  }),
  defineBlock({
    name: 'breakpoint',
    palette: 'test',
    shape: 'command',
    run(ctx) {
      ctx.pause();
    },
  }),
  defineBlock({
    name: 'random',
    palette: 'test',
    shape: 'value',
    gives: 'number',
    run(ctx) {
      return ctx.random();
    },
  }),
  defineBlock({
    name: 'broken',
    palette: 'test',
    shape: 'value',
    gives: 'number',
    run(ctx) {
      return ctx.fail('brokenValue');
    },
  }),
  defineBlock({
    name: 'secondsInside',
    palette: 'test',
    shape: 'value',
    gives: 'number',
    mouths: ['do'],
    run: (ctx) =>
      ctx.rehearse(function* (trial) {
        const start = trial.now();
        yield* trial.runMouth('do');
        return trial.now() - start;
      }),
  }),
  defineBlock({
    name: 'text',
    palette: 'test',
    shape: 'value',
    gives: 'anything',
    slots: { value: { type: 'text', default: '' } },
    run(_ctx, { value }) {
      return value;
    },
  }),
];

export const testPlugin = definePlugin({
  blocks,
  memory: testMemory,
  messages: ['said'],
  triggers: [{ name: 'signal' }, { name: 'keyPressed', outside: true }],
});
