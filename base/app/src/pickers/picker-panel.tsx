import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Position } from '@rbs/plugin-api';
import { useFocusReturn } from '../focus-return';
import { growOrigin, useContractOnClose } from '../popup-motion';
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

// The middle of the slot, or of the window when there is no slot.
function middleOf(slotBox: ScreenBox | undefined): Position {
  if (slotBox === undefined) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  return { x: slotBox.left + slotBox.width / 2, y: slotBox.top + slotBox.height / 2 };
}

// Next to the slot, measured before the first paint, so the panel never shows in the wrong spot.
// It grows from the slot's middle, kept on the panel's edge.
function usePanelSpot(slotBox: ScreenBox | undefined) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<CSSProperties>({ left: 0, top: 0 });
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const windowSize = { width: window.innerWidth, height: window.innerHeight };
    const place = placePicker(slotBox, size, windowSize, isRightToLeft(panel));
    setSpot({ ...place, transformOrigin: growOrigin(middleOf(slotBox), { ...place, ...size }) });
  }, [slotBox]);
  return { panelRef, spot };
}

// The backdrop takes the closing tap, so it never lands on a block (08 §11.2).
export function PickerPanel({ label, slotBox, onTapAway, onEscape, children }: PickerPanelProps) {
  const { panelRef, spot } = usePanelSpot(slotBox);
  // On a phone the picker opens as a bottom sheet instead (08 §13.2).
  const isSheet = useLayoutSize() === 'phone';
  useContractOnClose(panelRef);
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
