import type { ReactNode } from 'react';

// Simple 24 × 24 line icons drawn in the current text colour, so every theme colours them.
const ICON_PATHS = {
  play: 'M8 5v14l11-7z',
  stop: 'M7 7h10v10H7z',
  pause: 'M8 5v14M16 5v14',
  step: 'M6 5v14l9-7zM18 5v14',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 6h16M4 12h16M4 18h16',
  fullScreen: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  leaveFullScreen: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  hide: 'M5 12h14',
  palettes: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  // A side bar with an arrow that folds it away, or brings it back.
  hidePalettes: 'M4 5h16v14H4zM9 5v14M16 9.5 13.5 12l2.5 2.5',
  showPalettes: 'M4 5h16v14H4zM9 5v14M13.5 9.5 16 12l-2.5 2.5',
  blocks: 'M4 5h10v5H4zM4 14h16v5H4z',
  stage: 'M3 5h18v14H3zM7 15l3-4 3 3 2-2 3 3',
  panels: 'M3 4h18v16H3zM15 4v16',
};

/** The names of the window's own icons. */
export type IconName = keyof typeof ICON_PATHS;

/** One of the window's icons. It is hidden from screen readers: the button around it has the label. */
export function Icon({ name }: { name: IconName }): ReactNode {
  return (
    <svg
      className={`rbs-icon rbs-icon-${name}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  onClick: () => void;
  isDisabled?: boolean;
};

/** A button that shows only an icon. Its words show as a tip on hover and on keyboard focus (09 §11.2). */
export function IconButton({
  icon,
  label,
  onClick,
  isDisabled = false,
}: IconButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-icon-button"
      aria-label={label}
      data-tip={label}
      disabled={isDisabled}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}
