import type { BlockCtx, PluginApi } from '@rbs/plugin-api';
import type { StagePoint, StageService, StageSpritesService } from '../stage/services';
import memory from './memory';
import { noteMarkPicture } from './note-mark-picture';
import { turtleSpriteOf } from './sprites';
import { turtleOfStack } from './turtles';

// How long a turtle swells as a note starts. Shorter than a quick note, so a fast tune pulses on every note.
// On a screen set to reduce motion the stage brightens it instead, and shows no ♪.
const PULSE_SECONDS = 0.25;
// How long a ♪ takes to float up and fade away.
const NOTE_MARK_SECONDS = 0.8;
// At most this many ♪ float over one turtle at once, so quick notes and many turtles stay light.
const MOST_NOTE_MARKS = 3;
// In stage units, like the turtle's 40.
const NOTE_MARK_SIZE = 18;
// Where a ♪ starts from the turtle's middle: up and to the right, clear of the turtle, so a click still finds the turtle.
const NOTE_MARK_OFFSET = { x: 14, y: 32 };
const NOTE_MARK_SPRITE = 'turtle-note.';

// Each ♪ is its own sprite, taken off once it has faded. A turtle with its most ♪ afloat gets no new one.
function showNoteMark(api: PluginApi, ctx: BlockCtx, start: number, turtleAt: StagePoint): void {
  const shared = ctx.sharedMemory(memory);
  const stack = ctx.memory(memory).turtle;
  const afloat = (shared.noteMarkEnds[stack] ?? []).filter((end) => end > start);
  if (afloat.length >= MOST_NOTE_MARKS) return;
  shared.noteMarkEnds[stack] = [...afloat, start + NOTE_MARK_SECONDS];
  shared.noteMarksMade += 1;
  const id = `${NOTE_MARK_SPRITE}${String(shared.noteMarksMade)}`;
  const stage = api.services.get<StageService>('stage');
  stage.showSprite(start, id, {
    image: noteMarkPicture(turtleOfStack(ctx, stack).shell),
    at: { x: turtleAt.x + NOTE_MARK_OFFSET.x, y: turtleAt.y + NOTE_MARK_OFFSET.y },
    heading: 0,
    size: NOTE_MARK_SIZE,
    layer: 'actor',
  });
  const sprites = api.services.get<StageSpritesService>('stage.sprites');
  sprites.playEffect(start, id, { kind: 'rise', seconds: NOTE_MARK_SECONDS });
  stage.hideSprite(start + NOTE_MARK_SECONDS, id);
}

/** Shows that a thread's turtle plays a note starting at `start`: it swells and a ♪ floats up. */
export function showPlaying(api: PluginApi, ctx: BlockCtx, start: number): void {
  const id = turtleSpriteOf(ctx.memory(memory).turtle);
  const sprites = api.services.get<StageSpritesService>('stage.sprites');
  const turtle = sprites.findSprite(id);
  if (turtle === undefined) return;
  sprites.playEffect(start, id, { kind: 'grow', seconds: PULSE_SECONDS });
  showNoteMark(api, ctx, start, turtle.at);
}
