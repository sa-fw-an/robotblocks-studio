import { expect, test } from 'vitest';
import { laneView, secondsSeen } from '../lane';
import { pianoFor } from '../piano';
import { drawLane } from '../tools/draw-lane';
import { noteAt } from './make-song';

// The height of the picture over the piano as the tool opens in a low window.
const LOW_LANE_PIXELS = 160;

// A pen that keeps the words it writes. The stand-in has only the parts the drawing uses.
function penThatKeepsWords(written: string[]): CanvasRenderingContext2D {
  const draw = () => undefined;
  const pen = {
    clearRect: draw,
    fillRect: draw,
    beginPath: draw,
    roundRect: draw,
    fill: draw,
    stroke: draw,
    fillText: (words: string) => written.push(words),
  };
  return pen as unknown as CanvasRenderingContext2D;
}

test('notes one after another show their names in a low window too', () => {
  const written: string[] = [];
  const notes = [noteAt(0, 48), noteAt(0.5, 50), noteAt(1, 52)];
  const color = 'black';

  drawLane(penThatKeepsWords(written), {
    view: laneView(LOW_LANE_PIXELS, secondsSeen(notes), 0, false),
    look: {
      line: color,
      words: color,
      note: color,
      noteEdge: color,
      noteWords: color,
      played: color,
      playedWords: color,
      font: '12px sans-serif',
    },
    piano: pianoFor(notes),
    notes,
    results: [],
    awaited: [],
    bars: [],
    nameOf: (key) => `key ${String(key)}`,
    count: 0,
    width: 280,
    whiteWidth: 40,
    left: 0,
  });

  expect(written).toEqual(['key 48', 'key 50', 'key 52']);
});
