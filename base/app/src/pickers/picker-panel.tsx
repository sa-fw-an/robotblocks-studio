import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { themeColor } from './picker-styles';
import { placePicker } from './picker-place';
import type { ScreenBox } from './picker-place';

// The backdrop sits over the workspace and the panel over the backdrop.
const BACKDROP_LAYER = 1000;
const PANEL_LAYER = 1001;

const BACKDROP_STYLE: CSSProperties = { position: 'fixed', inset: 0, zIndex: BACKDROP_LAYER };

const PANEL_STYLE: CSSProperties = {
  position: 'fixed',
  zIndex: PANEL_LAYER,
  padding: 12,
  color: themeColor('text'),
  background: themeColor('panel'),
  border: `1px solid ${themeColor('border')}`,
  borderRadius: 12,
};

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

  // Measured before the first paint, so the panel never shows in the wrong spot.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    setSpot(placePicker(slotBox, size, { width: window.innerWidth, height: window.innerHeight }));
  }, [slotBox]);

  return (
    <>
      <div aria-hidden style={BACKDROP_STYLE} onClick={onTapAway} />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={label}
        style={{ ...PANEL_STYLE, ...spot }}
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
