// Adapted from ProseMirror's collaborative editing server, MIT, see NOTICE.md.
import { eventText } from '../routes/events.ts';
import type { JsonValue } from '../json.ts';

/** One step as a member sends it. The server never looks inside `step`. */
export type SentStep = { id: string; step: JsonValue };

/** The numbered steps of one room, in order. The oldest can be dropped once a snapshot holds them. */
export class StepHistory {
  // How many steps the room has had: the number of its newest step.
  seq = 0;
  // The bytes of the steps kept.
  bytes = 0;
  // Each step is kept as the finished event, made once, so every stream sends these same bytes.
  private events: Buffer[] = [];

  /** The number of the newest step that is no longer kept, or 0. */
  get droppedSeq(): number {
    return this.seq - this.events.length;
  }

  get keptCount(): number {
    return this.events.length;
  }

  /** Gives each step the next number. Check first that the sender has seen every step up to `seq`. */
  add(from: string, steps: readonly SentStep[]): void {
    for (const { id, step } of steps) {
      this.seq += 1;
      const event = Buffer.from(eventText('step', { seq: this.seq, from, id, step }));
      this.events.push(event);
      this.bytes += event.length;
    }
  }

  /** The event of the step after number `after`, or undefined when there is none yet. */
  eventAfter(after: number): Buffer | undefined {
    return this.events[after - this.droppedSeq];
  }

  /** Drops the steps up to number `seq`. */
  dropUpTo(seq: number): void {
    const dropCount = Math.max(0, seq - this.droppedSeq);
    for (const event of this.events.splice(0, dropCount)) this.bytes -= event.length;
  }
}
