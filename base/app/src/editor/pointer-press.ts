import type { Position } from '@rbs/plugin-api';

// A drag starts only after the pointer moves 4 px (mouse) or 8 px (touch); less is a tap.
const MOUSE_DRAG_DISTANCE = 4;
const TOUCH_DRAG_DISTANCE = 8;
// A long press is 500 ms, moving less than 8 px.
const LONG_PRESS_MILLISECONDS = 500;
const LONG_PRESS_BUZZ_MILLISECONDS = 10;

/** What a press on a block, a palette block or empty space turns into. Mouse, pen and touch use this one path. */
export type PressHandlers = {
  onTap: () => void;
  onLongPress: (at: Position) => void;
  onDragStart: (event: PointerEvent) => void;
  onDragMove: (event: PointerEvent) => void;
  onDragEnd: (event: PointerEvent) => void;
  onDragCancel: () => void;
  // True where a long press picks the press up instead of ending it: the next move drags in any direction.
  doesHoldPickUp?: boolean;
};

/** The pointer that started a press: where it went down and what kind it is. */
export type PressStart = {
  pointerId: number;
  clientX: number;
  clientY: number;
  pointerType: string;
  // True for the mouse, and for a finger when no other finger is down.
  isPrimary: boolean;
  target: EventTarget;
};

type Press = {
  start: PressStart;
  handlers: PressHandlers;
  stage: 'pressing' | 'held' | 'dragging' | 'done';
  longPressTimer: number;
  listen: (event: Event) => void;
  // Each event is heard twice while the pressed element is on the page: there and on the window.
  lastHeard: Event | undefined;
};

const FOLLOWED_EVENTS = ['pointermove', 'pointerup', 'pointercancel'] as const;

// iPhone Safari sends every event of a touch to the element first touched, even once it has left the page,
// and then the window never hears them. A dragged block leaves the page, so its press listens there too.
function listenPlaces(press: Press): EventTarget[] {
  return [window, press.start.target];
}

// Only one press at a time: a second finger never moves the first block.
let current: Press | undefined;

function finish(press: Press): void {
  press.stage = 'done';
  if (current === press) current = undefined;
  window.clearTimeout(press.longPressTimer);
  for (const place of listenPlaces(press)) {
    for (const type of FOLLOWED_EVENTS) place.removeEventListener(type, press.listen);
  }
}

// Lifting the finger would else click the block under the menu a long press opened, and the menu would close.
function stopClickOnLift(target: EventTarget): void {
  const heard = new AbortController();
  target.addEventListener(
    'touchend',
    (event) => {
      event.preventDefault();
      heard.abort();
    },
    { signal: heard.signal, passive: false },
  );
  target.addEventListener(
    'touchcancel',
    () => {
      heard.abort();
    },
    { signal: heard.signal },
  );
}

function longPress(press: Press): void {
  if (press.stage !== 'pressing') return;
  if (press.start.pointerType === 'touch') stopClickOnLift(press.start.target);
  if (press.handlers.doesHoldPickUp === true) press.stage = 'held';
  else finish(press);
  // A short buzz where the device has one; Safari has no vibrate.
  if ('vibrate' in navigator) navigator.vibrate(LONG_PRESS_BUZZ_MILLISECONDS);
  press.handlers.onLongPress({ x: press.start.clientX, y: press.start.clientY });
}

function move(press: Press, event: PointerEvent): void {
  const { start } = press;
  const reach = start.pointerType === 'mouse' ? MOUSE_DRAG_DISTANCE : TOUCH_DRAG_DISTANCE;
  const distance = Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY);
  const canStartDrag = press.stage === 'pressing' || press.stage === 'held';
  if (canStartDrag && distance >= reach) {
    press.stage = 'dragging';
    window.clearTimeout(press.longPressTimer);
    press.handlers.onDragStart(event);
  }
  if (press.stage === 'dragging') press.handlers.onDragMove(event);
}

// A cancel comes when the browser takes the pointer away, like a lost tab focus.
function end(press: Press, event: PointerEvent): void {
  const wasDragging = press.stage === 'dragging';
  // A press held and let go without moving is neither a tap nor a drag.
  const wasHeld = press.stage === 'held';
  finish(press);
  if (event.type === 'pointercancel') {
    if (wasDragging) press.handlers.onDragCancel();
    return;
  }
  if (wasDragging) press.handlers.onDragEnd(event);
  else if (!wasHeld) press.handlers.onTap();
}

/** Ends the press now, as if the browser took the pointer away: a pinch starting takes over from it. */
export function cancelPress(): void {
  if (current === undefined) return;
  const wasDragging = current.stage === 'dragging';
  const { handlers } = current;
  finish(current);
  if (wasDragging) handlers.onDragCancel();
}

/** Follows one pointer from down to up and calls the handler for a tap, a long press or a drag. */
export function followPress(start: PressStart, handlers: PressHandlers): void {
  // A primary pointer means nothing else is down, so an older press missed its pointerup and is stale.
  if (start.isPrimary) cancelPress();
  if (current !== undefined) return;
  const press: Press = {
    start,
    handlers,
    stage: 'pressing',
    longPressTimer: 0,
    listen: () => undefined,
    lastHeard: undefined,
  };
  current = press;
  press.listen = (event) => {
    if (!(event instanceof PointerEvent) || event.pointerId !== start.pointerId) return;
    if (event === press.lastHeard) return;
    press.lastHeard = event;
    if (event.type === 'pointermove') move(press, event);
    else end(press, event);
  };
  press.longPressTimer = window.setTimeout(() => {
    longPress(press);
  }, LONG_PRESS_MILLISECONDS);
  for (const place of listenPlaces(press)) {
    for (const type of FOLLOWED_EVENTS) place.addEventListener(type, press.listen);
  }
}
