// While following, the playhead stays this far across the part of the timeline in view.
const FOLLOW_PLACE = 0.75;
// Following shows at most this much room after the music's end (or the playhead, in a long rest), in pixels.
const ROOM_AFTER_END = 24;

/** Where the view scrolls to while it follows the playhead: the playhead a little past the middle of the part in view, but never so far that the empty room after the music's end comes into view, so a short score keeps its start in view. `inView` is how wide that part is on screen; `zoom` is how big the score is drawn. */
export function followScrollLeft(
  playheadX: number,
  musicEndX: number,
  inView: number,
  zoom: number,
): number {
  const playheadAtPlace = playheadX * zoom - inView * FOLLOW_PLACE;
  const endAtRightEdge = (Math.max(playheadX, musicEndX) + ROOM_AFTER_END) * zoom - inView;
  return Math.max(0, Math.min(playheadAtPlace, endAtRightEdge));
}
