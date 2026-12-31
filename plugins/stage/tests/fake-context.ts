import type { StageContext } from '../paint-drawing';

/** A 2D context that paints nothing: it records each call by name, with its numbers and text, and each picture drawn. */
export type FakeContext = StageContext & { calls: string[]; drawnImages: unknown[] };

/** The names of the recorded calls, in order, like `['beginPath', 'moveTo', 'stroke']`. */
export function callNames(context: FakeContext): string[] {
  return context.calls.map((call) => call.slice(0, call.indexOf('(')));
}

// A call's text leaves out objects, so each picture drawn is kept as well.
function recordImages(drawnImages: unknown[], recordCall: (...args: unknown[]) => void) {
  return (...args: unknown[]) => {
    drawnImages.push(args[0]);
    recordCall(...args);
  };
}

function recorderFor(calls: string[]) {
  return (name: string) => {
    return (...args: unknown[]) => {
      const shown = args.filter((arg) => typeof arg !== 'object').map((arg) => String(arg));
      calls.push(`${name}(${shown.join(', ')})`);
    };
  };
}

export function makeFakeContext(): FakeContext {
  const calls: string[] = [];
  const drawnImages: unknown[] = [];
  const record = recorderFor(calls);
  return {
    calls,
    drawnImages,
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
    drawImage: recordImages(drawnImages, record('drawImage')),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '',
    textAlign: 'start',
    direction: 'inherit',
  };
}

/** A stand-in for the browser's OffscreenCanvas, keeping each context it makes: the backdrop layer, the drawing layer, then the sprites. */
export class FakeCanvas {
  static contexts: FakeContext[] = [];
  readonly context = makeFakeContext();
  constructor() {
    FakeCanvas.contexts.push(this.context);
  }
  getContext() {
    return this.context;
  }
}
