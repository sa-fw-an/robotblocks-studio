import type { ReactNode } from 'react';
import { Icon, IconButton } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';

// Small copies of the window's parts, built from the window's own pieces and class names, so a picture changes
// whenever the window does. They sit in an inert, hidden part of the page: nothing in them can be pressed.

/** Finds the tour's words by their key. */
export type Find = (key: string) => string;

/** A row of a list or menu in a picture: its icon, and the key of its words under `pictureWords.`. */
export type PictureRow = { icon: IconName; words: string };

/** What a button in a picture does when pressed: nothing, since the picture is inert. */
export const IGNORE = (): void => undefined;

/** The tour's words for one part of a picture. */
export function word(find: Find, key: string): string {
  return find(`pictureWords.${key}`);
}

/** One of the window's icon buttons. The button a slide is about has a ring round it. */
export function PictureButton(props: {
  find: Find;
  icon: IconName;
  words: string;
  isLit?: boolean;
}): ReactNode {
  const button = (
    <IconButton icon={props.icon} label={word(props.find, props.words)} onClick={IGNORE} />
  );
  return props.isLit === true ? <span className="tour-lit">{button}</span> : button;
}

function rowClass(row: PictureRow, lit: string | undefined): string | undefined {
  return row.words === lit ? 'tour-lit-row' : undefined;
}

/** A menu of the window, like a block's or the Help button's, with one row lit, or none. */
export function Menu(props: { find: Find; rows: PictureRow[]; lit?: string }): ReactNode {
  return (
    <div className="rbs-menu tour-menu">
      {props.rows.map((row) => (
        <button key={row.words} type="button" className={rowClass(row, props.lit)}>
          <Icon name={row.icon} />
          {word(props.find, row.words)}
        </button>
      ))}
    </div>
  );
}

/** The theme's fill and outline colours for a block colour name, like `turtle.graphics`. */
export function blockColors(colorName: string): { fill: string; stroke: string } {
  const start = `--block-${colorName.replaceAll('.', '-')}`;
  return { fill: `var(${start}-fill)`, stroke: `var(${start}-stroke)` };
}

/** A card's header, like the stage window's or the side panel's: its icon, its name and its buttons. */
export function CardHeaderPicture(props: {
  icon: IconName;
  title: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div className="rbs-card-header">
      <Icon name={props.icon} />
      <span className="rbs-card-title">{props.title}</span>
      <div className="rbs-card-buttons">{props.children}</div>
    </div>
  );
}
