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
  // Drawn for left to right; a view mirrors them in right to left.
  next: 'M9 5l7 7-7 7',
  previous: 'M15 5l-7 7 7 7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  alert: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  fullScreen: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  // Show all blocks: a lens with a whole block in it, so it can't be taken for full screen's corners.
  showAll: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM16 16l5 5M7.5 8h6v5h-6z',
  leaveFullScreen: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  hide: 'M5 12h14',
  palettes: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  // Float the palette bar or a tool window, dock it back beside the side panels, open or close every row.
  popOut: 'M14 4h6v6M20 4l-8 8M18 14v6H4V6h6',
  dockIn: 'M18 14v6H4V6h6M20 4l-8 8M12 7v5h5',
  expandAll: 'M7 9l5-5 5 5M7 15l5 5 5-5',
  collapseAll: 'M7 4l5 5 5-5M7 20l5-5 5 5',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20',
  // A start block with one block in its mouth.
  blocks:
    'M4.8 5.8H6.2L8.3 3.2l2.1 2.6h8.8a.8.8 0 0 1 .8.8v4H8.6v6h5.6a.8.8 0 0 1 .8.8v3a.8.8 0 0 1-.8.8H4.8a.8.8 0 0 1-.8-.8V6.6a.8.8 0 0 1 .8-.8zM20 10.6v5.2a.8.8 0 0 1-.8.8H14',
  stage: 'M3 5h18v14H3zM7 15l3-4 3 3 2-2 3 3',
  panels: 'M3 4h18v16H3zM15 4v16',
  // The tool window's own buttons.
  rollUp: 'M6 15l6-6 6 6',
  rollDown: 'M6 9l6 6 6-6',
  maximize: 'M5 5h14v14H5z',
  restore: 'M8 8h11v11H8zM5 16V5h11',
  minimize: 'M6 12h12',
  // The rail and side panel: open the side panel, and show every tool as a grid of tiles.
  panelOpen: 'M3 4h18v16H3zM15 4v16M8 9l3 3-3 3',
  toolGrid:
    'M5 5h3v3H5zM10.5 5h3v3h-3zM16 5h3v3h-3zM5 10.5h3v3H5zM10.5 10.5h3v3h-3zM16 10.5h3v3h-3zM5 16h3v3H5zM10.5 16h3v3h-3zM16 16h3v3h-3z',
  send: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  // A tool names one of these as its icon; a name not here shows the plain tool icon.
  tool: 'M14 6a4 4 0 0 0-5 5l-6 6 3 3 6-6a4 4 0 0 0 5-5l-3 3-3-3z',
  grid: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  ruler: 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4',
  // Bars coming down to a row of keys.
  fallingBars: 'M5 3h3v5H5zM11 7h3v5h-3zM17 3h3v3h-3zM3 16h18v5H3zM9 16v5M15 16v5',
  // Parts of a song from left to right, in two rows.
  songParts: 'M3 5h7v5H3zM13 5h8v5h-8zM3 14h4v5H3zM10 14h11v5H10z',
  keys: 'M3 5h18v14H3zM8 5v8M13 5v8M18 5v8M8 13v6M13 13v6M18 13v6',
  wheel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4',
  dial: 'M3 16a9 9 0 1 1 18 0M12 16l4-5',
  // The same gauge with its needle leaning back: the Slow speed.
  slowDial: 'M3 16a9 9 0 1 1 18 0M12 16l-4-5',
  wave: 'M2 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
  slider: 'M4 8h16M4 16h16M9 5v6M15 13v6',
  sliderRows: 'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M11 16v4',
  unevenTicks: 'M3 19h18M4.5 15V5M10.5 15v-5M13.5 15V5M19.5 15v-5',
  stairs: 'M4 20h4v-4h4v-4h4V8h4V4',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  // One each for the tools that would otherwise share a picture.
  hum: 'M8 3a2.5 2.5 0 0 0-2.5 2.5v6a2.5 2.5 0 0 0 5 0v-6A2.5 2.5 0 0 0 8 3zM2.5 11a5.5 5.5 0 0 0 11 0M8 16.5V21M16 8c1.2-3.5 2.4-3.5 3.6 0s1.2 3.5 2.4 0',
  chord:
    'M15 19V3M12 6a3 2 0 1 0 0 4 3 2 0 0 0 0-4zM12 11.5a3 2 0 1 0 0 4 3 2 0 0 0 0-4zM12 17a3 2 0 1 0 0 4 3 2 0 0 0 0-4z',
  rolledChord:
    'M5 3c2.5 1.5 2.5 3 0 4.5s-2.5 3 0 4.5 2.5 3 0 4.5-2.5 3 0 4.5M15.5 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM15.5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM15.5 16.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  crossings:
    'M7 3v2.5M7 10.5V21M17 3v10.5M17 18.5V21M3 8h1.5M9.5 8H21M3 16h11.5M19.5 16H21M7 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM17 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  faders: 'M6 4v16M12 4v16M18 4v16M3.5 14.5h5M9.5 8h5M15.5 12h5',
  scope: 'M3 5h18v14H3zM6 12c1-4.5 3-4.5 4 0 .3 1.3.8 2 2 2s1.7-.7 2-2c1-4.5 3-4.5 4 0',
  tuningFork: 'M8 3v6a4 4 0 0 0 8 0V3M12 13v8',
  dividedCircle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v4M21 12h-4M12 21v-4M3 12h4',
  soundBars: 'M4 10v4M8 6.5v11M12 3v18M16 7.5v9M20 10v4',
  barChart: 'M4 4v16h16M8.5 16v-4M13 16V7.5M17.5 16v-6',
  scanBlock: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 11h8v4.5H8zM9.5 11V9M14.5 11V9',
  // A palette names one of these, or any icon above, to show beside its name.
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  span: 'M6.5 14.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM17.5 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 15l6-6',
  loop: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  hash: 'M5 9h15M4 15h15M10 3 8 21M16 3l-2 18',
  toggle: 'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6zM16 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  puzzle: 'M5 8h3.5a2.5 2.5 0 1 1 5 0H17v3.5a2.5 2.5 0 1 1 0 5V20H5z',
  quaver: 'M12 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM12 18V3c2 2 6 3 6 7',
  metronome: 'M9 3h6l4 18H5zM12 17l4-9M6 15h12',
  rising: 'M4 20v-4M9 20v-8M14 20V8M19 20V4',
  trill:
    'M3 7c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0 3 2.5 4.5 0M9 14.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 17.5V11',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  // A person with both arms up.
  dancer:
    'M12 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 5l3.5 5h7L19 5M12 10v5M12 15l-5 2 2 5M12 15l5 3-1 4',
  cylinder:
    'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7',
  curve: 'M4 20c0-8 6-14 14-14M14 2l4 4-4 4',
  pen: 'M15 4l5 5L9 20H4v-5zM13 6l5 5',
  layers: 'M12 3 3 7.5l9 4.5 9-4.5zM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5',
  book: 'M4 4h5a3 3 0 0 1 3 2 3 3 0 0 1 3-2h5v15h-5a3 3 0 0 0-3 2 3 3 0 0 0-3-2H4zM12 6v15',
  people:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6',
  addPerson: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M18 8v6M15 11h6',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16',
  cursor: 'M5 3l14 7-6 2-2 6z',
  addImage:
    'M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7M4 17l5-5 4 4 2-2 5 5M18 3v6M15 6h6',
  image: 'M3 5h18v14H3zM8.5 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5-11 9',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  // Icons beside words in lists and menus: Settings, the block menu, the trash and the dialogs.
  folder: 'M3 5h6l2 2.5h10V19H3z',
  file: 'M14 3H6v18h12V7zM14 3v4h4',
  newFile: 'M14 3H6v18h12V7zM14 3v4h4M12 11v6M9 14h6',
  textFile: 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6',
  scoreFile:
    'M14 3H6v18h12V7zM14 3v4h4M11.5 17a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM11.5 17v-6l3 1.5',
  // Lines of words with a quaver, for words that are sung.
  lyrics:
    'M4 6h9M4 11h7M4 16h5M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM18 17V5c.5 1.5 3 2 3 4.5',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 15V4M7 9l5-5 5 5M5 20h14',
  // The three big corner marks of a QR code, and some of its squares.
  qrCode:
    'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM7 7h.01M17 7h.01M7 17h.01M14 14h2v2M20 14v2h-1M14 20v-1M17 20h3v-1',
  share: 'M12 14V3M8 7l4-4 4 4M8 10H5v10h14V10h-3',
  bookmark: 'M6 3h12v18l-6-4.5L6 21z',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff:
    'M4 4l16 16M9.5 5.4A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.7M6 7.4A16 16 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3c-2.5 2.5-3.8 5.5-3.8 9s1.3 6.5 3.8 9',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5.5M12 7.5h.01',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  duplicate: 'M9 9h11v11H9zM15 9V4H4v11h5M14.5 12v5M12 14.5h5',
  branch:
    'M6 8v8M18 8c0 5-12 3-12 8M6 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  paste: 'M9 3h6v3H9zM9 4.5H6V21h12V4.5h-3',
  trash: 'M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  eraser: 'M11 20h9M4 15l9-9a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-8 8H8zM9 10l6 6',
  wrapEdges: 'M3 4v16M21 4v16M13 12h5M15 9l3 3-3 3M6 12h3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M7 10l5 5 5-5',
  tidy: 'M4 6h10M4 12h16M4 18h12',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5',
  select: 'M4 4h3M10 4h4M17 4h3v3M20 10v4M20 17v3h-3M14 20h-4M7 20H4v-3M4 14v-4M4 7V4',
  // The project menu; New uses newFile.
  save: 'M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7',
  saveCopy: 'M10 4v11M5 10l5 5 5-5M4 20h8M18 14v6M15 17h6',
  open: 'M3 6h6l2 2h8v3M3 6v13h15l3-8H6l-3 8',
  examples:
    'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  export: 'M12 3v12M8 7l4-4 4 4M4 13v7h16v-7',
  // Record a live video: a ring round a smaller ring, like a camera's record button.
  record: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
};

/** Whether a name is one of the window's icons, like the icon a tool names. */
export function isIconName(name: string | undefined): name is IconName {
  return name !== undefined && name in ICON_PATHS;
}

/** The names of the window's own icons. */
export type IconName = keyof typeof ICON_PATHS;

/** A plugin's icon, or the plain plugin icon when it names none the window draws. */
export function pluginIcon(icon: string | undefined): IconName {
  return isIconName(icon) ? icon : 'puzzle';
}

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
  // Draws its words beside the icon too, for the toolbar, which shows them while it has room.
  hasWords?: boolean;
};

/** A button that shows only an icon. Its words show as a tip on hover and on keyboard focus. */
export function IconButton({
  icon,
  label,
  onClick,
  isDisabled = false,
  hasWords = false,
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
      {hasWords && <span className="rbs-button-words">{label}</span>}
    </button>
  );
}
