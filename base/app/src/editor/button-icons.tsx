// Small line icons for the workspace's square buttons. They take the button's own text colour.
const ICON_SIZE = 20;

const ICON_PATHS = {
  trash: 'M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11',
  home: 'M3 10l7-6 7 6M5 9v8h10V9',
  'zoom-out': 'M4 10h12',
  'zoom-in': 'M4 10h12M10 4v12',
};

/** The name of one of the square buttons' icons. */
export type IconName = keyof typeof ICON_PATHS;

/** One icon, hidden from screen readers: the button's label says what it does. */
export function ButtonIcon(props: { name: IconName }) {
  return (
    <svg width={ICON_SIZE} height={ICON_SIZE} viewBox="0 0 20 20" aria-hidden="true">
      <path d={ICON_PATHS[props.name]} fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
