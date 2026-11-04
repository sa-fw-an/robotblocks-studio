// Drawn like the window's own icons (24 by 24, lines only), for the buttons the window has no icon for.
const ICON_PATHS = {
  staff: 'M3 4h18M3 8h18M3 12h18M3 16h18M3 20h18',
  pianoRoll: 'M3 4v16M7 7h6M11 12h9M7 17h5',
  separate: 'M3 3h18M3 6h18M3 9h18M3 15h18M3 18h18M3 21h18',
  condensed: 'M3 5l5 7-5 7M10 8h11M10 12h11M10 16h11',
  follow: 'M7 3v18M11 12h9M17 9l3 3-3 3',
};

type ToolbarIconName = keyof typeof ICON_PATHS;

/** One of the toolbar's own icons, hidden from screen readers: the button around it has the label. */
export function ToolbarIcon({ name }: { name: ToolbarIconName }) {
  return (
    <svg className="rbs-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
