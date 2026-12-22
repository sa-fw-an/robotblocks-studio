import type { ReactNode } from 'react';
import { FILM_PAGE, TITLE } from './colors';

type FilmTitleProps = {
  name: string;
  lines: readonly string[];
  tagline: string;
  isTaglineShown: boolean;
  // A button under the line, like Continue in the still frame.
  action?: ReactNode;
};

// The page's icon: the one the page gives the browser tab, the same picture as the 3D logo.
function findPageIcon(): string | undefined {
  return document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href;
}

/** The page's own title over the film. While the film plays the 3D letters are the title, so these keep its
    place for screen readers but stay hidden; they show in the still frame, or if the 3D letters cannot load. */
export function FilmTitle({
  name,
  lines,
  tagline,
  isTaglineShown,
  action,
}: FilmTitleProps): ReactNode {
  const icon = findPageIcon();
  const [first = '', second = ''] = lines;
  return (
    <div className="intro-title" style={{ color: FILM_PAGE.ink }}>
      <h1 aria-label={name}>
        {icon !== undefined && <img className="intro-title-icon" src={icon} role="presentation" />}
        <span className="intro-title-words" style={{ color: TITLE.fill }}>
          <span className="intro-title-line">{first}</span>
          <span className="intro-title-line" data-small>
            {second}
          </span>
        </span>
      </h1>
      <p data-shown={isTaglineShown ? true : undefined}>{tagline}</p>
      {action}
    </div>
  );
}
