import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFocusReturn } from '../focus-return';
import { isRightToLeft } from '../reading-direction';
import './pickers.css';
import { placePicker } from './picker-place';
import type { ScreenBox } from './picker-place';

type PickerPanelProps = {
  label: string;
  slotBox: ScreenBox | undefined;
  onTapAway: () => void;
  onEscape: () => void;
  children: ReactNode;
};

// The backdrop takes the closing tap, so it never lands on a block (08 §11.2).
export function PickerPanel({ label, slotBox, onTapAway, onEscape, children }: PickerPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ left: 0, top: 0 });
  useFocusReturn();

  // Measured before the first paint, so the panel never shows in the wrong spot.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const windowSize = { width: window.innerWidth, height: window.innerHeight };
    setSpot(placePicker(slotBox, size, windowSize, isRightToLeft(panel)));
  }, [slotBox]);

  return (
    <>
      <div aria-hidden className="rbs-picker-backdrop" onClick={onTapAway} />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={label}
        className="rbs-picker-panel"
        style={spot}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          // Escape here closes the picker only; it must not also stop the program (09 §7.1).
          event.stopPropagation();
          onEscape();
        }}
      >
        {children}
      </div>
    </>
  );
}
