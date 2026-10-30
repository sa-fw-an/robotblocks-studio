import type { StageContext } from '../paint-drawing';

/** A 2D context that paints nothing: it records each call by name, with its numbers and text. */
export type FakeContext = StageContext & { calls: string[] };

/** The names of the recorded calls, in order, like `['beginPath', 'moveTo', 'stroke']`. */
export function callNames(context: FakeContext): string[] {
  return context.calls.map((call) => call.slice(0, call.indexOf('(')));
}

export function makeFakeContext(): FakeContext {
  const calls: string[] = [];
  const record = (name: string) => {
    return (...args: unknown[]) => {
      const shown = args.filter((arg) => typeof arg !== 'object').map((arg) => String(arg));
      calls.push(`${name}(${shown.join(', ')})`);
    };
  };
  return {
    calls,
    setTransform: record('setTransform'),
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    beginPath: record('beginPath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    arc: record('arc'),
    closePath: record('closePath'),
    stroke: record('stroke'),
    fill: record('fill'),
    save: record('save'),
    restore: record('restore'),
    translate: record('translate'),
    scale: record('scale'),
    rotate: record('rotate'),
    fillText: record('fillText'),
    drawImage: record('drawImage'),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '',
    textAlign: 'start',
    direction: 'inherit',
  };
}
