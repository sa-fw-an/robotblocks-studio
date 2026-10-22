import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFocusReturn } from '../focus-return';
import { isRightToLeft } from '../reading-direction';
import { useLayoutSize } from '../window/layout-size';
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

// Next to the slot, measured before the first paint, so the panel never shows in the wrong spot.
function usePanelSpot(slotBox: ScreenBox | undefined) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const windowSize = { width: window.innerWidth, height: window.innerHeight };
    setSpot(placePicker(slotBox, size, windowSize, isRightToLeft(panel)));
  }, [slotBox]);
  return { panelRef, spot };
}

// The backdrop takes the closing tap, so it never lands on a block (08 §11.2).
export function PickerPanel({ label, slotBox, onTapAway, onEscape, children }: PickerPanelProps) {
  const { panelRef, spot } = usePanelSpot(slotBox);
  // On a phone the picker opens as a bottom sheet instead (08 §13.2).
  const isSheet = useLayoutSize() === 'phone';
  useFocusReturn();

  return (
    <>
      <div aria-hidden className="rbs-picker-backdrop" onClick={onTapAway} />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={label}
        className={isSheet ? 'rbs-picker-panel is-sheet' : 'rbs-picker-panel'}
        style={isSheet ? undefined : spot}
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
