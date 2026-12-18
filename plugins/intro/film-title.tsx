import type { ReactNode } from 'react';
import { FILM_PAGE, letterEdge } from './colors';
import { LETTER_COLORS } from './film-times';

type FilmTitleProps = {
  name: string;
  lines: readonly string[];
  tagline: string;
  isTaglineShown: boolean;
  // A button under the line, like Continue in the still frame.
  action?: ReactNode;
};

// The page's icon: the one the page gives the browser tab, the same picture as the 3D icon.
function findPageIcon(): string | undefined {
  return document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href;
}

// Each letter takes the next block colour, in the same order as the 3D title's letters.
function ColoredLine({
  text,
  firstIndex,
  isSmall,
}: {
  text: string;
  firstIndex: number;
  isSmall: boolean;
}) {
  return (
    <span className="intro-title-line" data-small={isSmall ? true : undefined}>
      {Array.from(text).map((char, i) => {
        const colors = LETTER_COLORS[(firstIndex + i) % LETTER_COLORS.length];
        const stroke = colors === undefined ? undefined : `0.05em ${letterEdge(colors.fill)}`;
        return (
          <span key={i} style={{ color: colors?.fill, WebkitTextStroke: stroke }}>
            {char}
          </span>
        );
      })}
    </span>
  );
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
        <span className="intro-title-words">
          <ColoredLine text={first} firstIndex={0} isSmall={false} />
          <ColoredLine text={second} firstIndex={Array.from(first).length} isSmall />
        </span>
      </h1>
      <p data-shown={isTaglineShown ? true : undefined}>{tagline}</p>
      {action}
    </div>
  );
}
