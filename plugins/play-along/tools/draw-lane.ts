import type { NoteResults } from '../judge';
import { seenTimes, topOf } from '../lane';
import type { LaneView } from '../lane';
import type { Piano, PianoKey } from '../piano';
import type { PlayedBar } from '../../music/services';
import type { SongNote } from '../song';

/** The theme's colours and letters for the picture, read from its CSS once for each theme. */
export type LaneLook = Record<
  'line' | 'words' | 'note' | 'noteEdge' | 'noteWords' | 'played' | 'playedWords',
  string
> & { font: string };

/** Everything one drawing needs. `whiteWidth` and `left` are in pixels: how wide a white key is and how far the piano is scrolled. */
export type LanePicture = {
  view: LaneView;
  look: LaneLook;
  piano: Piano;
  notes: readonly SongNote[];
  results: NoteResults;
  awaited: readonly SongNote[];
  bars: readonly PlayedBar[];
  nameOf: (key: number) => string;
  count: number;
  width: number;
  whiteWidth: number;
  left: number;
};

const CORNER = 4;
const SHORTEST_NOTE = 6;
// Two notes one after another on one key keep this much air between them.
const NOTE_GAP = 2;
const SMALLEST_NAMED_WIDTH = 20;
const SMALLEST_NAMED_HEIGHT = 14;
const LINE_WIDTH = 2;
const TEXT_INSET = 6;
const COUNT_FONT_PIXELS = 64;
const STRIPE_ALPHA = 0.05;
const BAR_LINE_ALPHA = 0.18;
const MISSED_ALPHA = 0.7;

type Box = { x: number; y: number; width: number; height: number };

function keyBox({ left, width }: PianoKey, picture: LanePicture) {
  const { whiteWidth } = picture;
  return { x: left * whiteWidth - picture.left, width: width * whiteWidth };
}

// Faint columns over the black keys carry the eye from a note down to its key.
function drawGround(pen: CanvasRenderingContext2D, picture: LanePicture): void {
  const { look, view, width, piano } = picture;
  pen.clearRect(0, 0, width, view.height);
  pen.globalAlpha = STRIPE_ALPHA;
  pen.fillStyle = look.line;
  for (const key of piano.keys) {
    if (!key.isBlack) continue;
    const box = keyBox(key, picture);
    pen.fillRect(box.x, 0, box.width, view.height);
  }
  pen.globalAlpha = 1;
}

function drawBars(pen: CanvasRenderingContext2D, picture: LanePicture): void {
  const { look, view, width, bars } = picture;
  const { from, to } = seenTimes(view);
  pen.textAlign = 'left';
  pen.textBaseline = 'bottom';
  for (const { at, number } of bars) {
    if (at < from) continue;
    if (at > to) return;
    const y = Math.round(topOf(view, at));
    pen.globalAlpha = BAR_LINE_ALPHA;
    pen.fillStyle = look.line;
    pen.fillRect(0, y, width, 1);
    pen.globalAlpha = 1;
    pen.fillStyle = look.words;
    pen.fillText(String(number), TEXT_INSET, y - 2);
  }
}

function drawNoteName(pen: CanvasRenderingContext2D, name: string, box: Box, inset: number): void {
  if (box.width < SMALLEST_NAMED_WIDTH || box.height < SMALLEST_NAMED_HEIGHT) return;
  pen.textAlign = 'center';
  pen.textBaseline = 'bottom';
  pen.fillText(name, box.x + box.width / 2, box.y + box.height - inset, box.width - inset);
}

function drawNote(
  pen: CanvasRenderingContext2D,
  picture: LanePicture,
  index: number,
  box: Box,
): void {
  const { look, results, notes, awaited } = picture;
  const note = notes[index];
  if (note === undefined) return;
  const result = results[index];
  pen.beginPath();
  pen.roundRect(box.x, box.y, box.width, box.height, CORNER);
  // A note gone by is only an outline, so it differs from a played one in more than colour.
  if (result?.kind === 'missed') {
    pen.globalAlpha = MISSED_ALPHA;
    pen.strokeStyle = look.words;
    pen.lineWidth = 1;
    pen.stroke();
    pen.globalAlpha = 1;
    return;
  }
  pen.fillStyle = result === undefined ? look.note : look.played;
  pen.fill();
  const isAwaited = awaited.includes(note);
  pen.strokeStyle = isAwaited ? look.line : look.noteEdge;
  pen.lineWidth = isAwaited ? 2 * LINE_WIDTH : 1;
  pen.stroke();
  pen.fillStyle = result === undefined ? look.noteWords : look.playedWords;
  // The thick outline of an awaited note lies half inside its box, so its name keeps clear of it.
  drawNoteName(pen, picture.nameOf(note.key), box, isAwaited ? 2 * LINE_WIDTH : 2);
}

// Only what is in sight is drawn, so a song of thousands of notes draws as fast as a short one.
function drawNotes(pen: CanvasRenderingContext2D, picture: LanePicture): void {
  const { notes, piano, view, width } = picture;
  const { from, to } = seenTimes(view);
  const lowest = piano.keys[0]?.key ?? 0;
  for (let index = 0; index < notes.length; index += 1) {
    const note = notes[index];
    if (note === undefined || note.at > to) return;
    const key = piano.keys[note.key - lowest];
    if (note.at + note.seconds < from || key === undefined) continue;
    const { x, width: keyWidth } = keyBox(key, picture);
    if (x + keyWidth < 0 || x > width) continue;
    const height = Math.max(note.seconds * view.pixelsPerSecond - NOTE_GAP, SHORTEST_NOTE);
    const box = { x: x + 1, y: topOf(view, note.at) - height, width: keyWidth - 2, height };
    drawNote(pen, picture, index, box);
  }
}

function drawLine(pen: CanvasRenderingContext2D, picture: LanePicture): void {
  const { look, view, width, count } = picture;
  pen.fillStyle = look.line;
  pen.fillRect(0, Math.round(topOf(view, view.songTime)) - LINE_WIDTH / 2, width, LINE_WIDTH);
  if (count === 0) return;
  pen.fillStyle = look.line;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = look.font.replace(/[\d.]+px/, `${String(COUNT_FONT_PIXELS)}px`);
  pen.fillText(String(count), width / 2, view.lineTop / 2);
}

/** Draws the song's notes over the piano at this moment, the bar lines, the line where a note sounds, and the count-in. */
export function drawLane(pen: CanvasRenderingContext2D, picture: LanePicture): void {
  pen.font = picture.look.font;
  drawGround(pen, picture);
  drawBars(pen, picture);
  drawNotes(pen, picture);
  drawLine(pen, picture);
}
