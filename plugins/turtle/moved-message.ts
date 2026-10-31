import type { BlockCtx } from '@rbs/plugin-api';

/** What one move block did, with the numbers it used, for the `turtle.moved` message (11 §5.3). */
type Moved =
  | { kind: 'forward' | 'back' | 'left' | 'right'; amount: number }
  | { kind: 'arc'; angle: number; radius: number }
  | { kind: 'setHeading'; heading: number }
  | { kind: 'setXY'; x: number; y: number };

/** Says what a move block did, with its thread and block, so the Live score can draw it (11 §6.4). */
export function sendMoved(ctx: BlockCtx, moved: Moved): void {
  ctx.send('turtle.moved', { thread: ctx.thread.id, block: ctx.block, ...moved });
}
