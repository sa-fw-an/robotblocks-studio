import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { clampZoom, zoomedByWheel } from '../zoom';
import type { Zoom, ZoomCentre } from './use-zoom';

/** Two fingers on the score: where each is, by its pointer id, and the zoom and spread when the second one landed. */
type Pinch = { fingers: Map<number, ZoomCentre>; startSpread: number; startZoom: number };

function spreadOf(fingers: Map<number, ZoomCentre>): number {
  const [first, second] = [...fingers.values()];
  if (first === undefined || second === undefined) return 0;
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function middleOf(fingers: Map<number, ZoomCentre>): ZoomCentre {
  const points = [...fingers.values()];
  const x = points.reduce((total, point) => total + point.x, 0) / points.length;
  const y = points.reduce((total, point) => total + point.y, 0) / points.length;
  return { x, y };
}

// A point of the page as pixels into the score's view.
function inView(scroller: HTMLElement, event: { clientX: number; clientY: number }): ZoomCentre {
  const box = scroller.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

// Ctrl or Cmd with the wheel (and a trackpad pinch, which browsers send as one) zooms round the pointer.
function onWheel(scroller: HTMLElement, zoom: RefObject<Zoom>, event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const level = zoomedByWheel(zoom.current.level, event.deltaY);
  zoom.current.zoomTo(level, inView(scroller, event));
}

// Two fingers moving apart zoom in, round the point between them.
function onFingerMove(
  scroller: HTMLElement,
  zoom: RefObject<Zoom>,
  pinch: Pinch,
  event: PointerEvent,
) {
  if (!pinch.fingers.has(event.pointerId)) return;
  pinch.fingers.set(event.pointerId, inView(scroller, event));
  if (pinch.fingers.size !== 2 || pinch.startSpread === 0) return;
  const level = clampZoom((pinch.startZoom * spreadOf(pinch.fingers)) / pinch.startSpread);
  zoom.current.zoomTo(level, middleOf(pinch.fingers));
}

/** Lets Ctrl or Cmd with the wheel, and a pinch of two fingers, zoom the score. */
export function useZoomGestures(scrollRef: RefObject<HTMLDivElement | null>, zoom: Zoom) {
  // The listeners stay on while the zoom changes, so they read the newest zoom through this.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller === null) return;
    const pinch: Pinch = { fingers: new Map(), startSpread: 0, startZoom: 1 };
    const wheel = (event: WheelEvent) => {
      onWheel(scroller, zoomRef, event);
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      // A primary finger is the first one down, so any still here is one whose lift was never heard.
      if (event.isPrimary) pinch.fingers.clear();
      pinch.fingers.set(event.pointerId, inView(scroller, event));
      pinch.startSpread = spreadOf(pinch.fingers);
      pinch.startZoom = zoomRef.current.level;
    };
    const move = (event: PointerEvent) => {
      onFingerMove(scroller, zoomRef, pinch, event);
    };
    const up = (event: PointerEvent) => {
      pinch.fingers.delete(event.pointerId);
    };
    // The wheel listener is not passive, so it can stop the page itself zooming.
    scroller.addEventListener('wheel', wheel, { passive: false });
    scroller.addEventListener('pointerdown', down);
    scroller.addEventListener('pointermove', move);
    for (const name of ['pointerup', 'pointercancel'] as const) scroller.addEventListener(name, up);
    return () => {
      scroller.removeEventListener('wheel', wheel);
      scroller.removeEventListener('pointerdown', down);
      scroller.removeEventListener('pointermove', move);
      for (const name of ['pointerup', 'pointercancel'] as const) {
        scroller.removeEventListener(name, up);
      }
    };
  }, [scrollRef]);
}
