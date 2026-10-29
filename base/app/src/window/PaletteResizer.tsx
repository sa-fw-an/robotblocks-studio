import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { isRightToLeft, keyAsLeftToRight } from '../reading-direction';
import { keepWidthInRange, NARROWEST_PX, WIDEST_PX } from './palette-width';
import type { BarLayout } from './palette-width';

// One arrow key press moves the edge this far.
const KEY_STEP_PX = 16;

type PaletteResizerProps = {
  width: number;
  layout: BarLayout;
  label: string;
  // While dragging, the new width is shown; it is stored only when the drag ends.
  onResize: (width: number) => void;
  onResizeEnd: (width: number) => void;
  onReset: () => void;
};

// Where a drag started. Right to left the bar's end edge is its left edge, so the drag runs the other way.
type Drag = { startX: number; startWidth: number; direction: number; layout: BarLayout };

function widthAfterDrag(drag: Drag, pointerX: number): number {
  return keepWidthInRange(drag.startWidth + (pointerX - drag.startX) * drag.direction, drag.layout);
}

// The arrow pointing away from the bar makes it wider (WAI-ARIA window splitter pattern).
function widthAfterKey(event: KeyboardEvent, width: number, layout: BarLayout): number | undefined {
  const key = keyAsLeftToRight(event);
  if (key === 'ArrowRight') return keepWidthInRange(width + KEY_STEP_PX, layout);
  if (key === 'ArrowLeft') return keepWidthInRange(width - KEY_STEP_PX, layout);
  return undefined;
}

// A mouse, pen or finger drags the edge; the pointer is captured, so the drag follows it anywhere.
function useEdgeDrag({ width, layout, onResize, onResizeEnd }: PaletteResizerProps) {
  const drag = useRef<Drag | undefined>(undefined);
  function end(newWidth: number): void {
    drag.current = undefined;
    onResizeEnd(newWidth);
  }
  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      const direction = isRightToLeft(event.currentTarget) ? -1 : 1;
      drag.current = { startX: event.clientX, startWidth: width, direction, layout };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (drag.current !== undefined) onResize(widthAfterDrag(drag.current, event.clientX));
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      if (drag.current !== undefined) end(widthAfterDrag(drag.current, event.clientX));
    },
    // The browser took the pointer away, so the bar goes back to where it was.
    onPointerCancel() {
      if (drag.current !== undefined) end(drag.current.startWidth);
    },
  };
}

/** The palette bar's end edge: drag it, or use the arrow keys, to change the bar's width. A double-click resets it. */
export function PaletteResizer(props: PaletteResizerProps) {
  const dragHandlers = useEdgeDrag(props);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={props.label}
      aria-controls="rbs-palette-bar"
      aria-valuenow={props.width}
      aria-valuemin={NARROWEST_PX}
      aria-valuemax={WIDEST_PX[props.layout]}
      tabIndex={0}
      className="rbs-palette-resizer"
      {...dragHandlers}
      onDoubleClick={props.onReset}
      onKeyDown={(event) => {
        const newWidth = widthAfterKey(event, props.width, props.layout);
        if (newWidth === undefined) return;
        event.preventDefault();
        props.onResizeEnd(newWidth);
      }}
    />
  );
}
