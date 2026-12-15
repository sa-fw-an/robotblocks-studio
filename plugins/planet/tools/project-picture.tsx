import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';

type ProjectPictureProps = { thumbnail: string | null; alt: string; noPicture: string };

/** A shared project's picture in the stage's shape, 4 by 3, or a quiet stand-in when it has none. */
export function ProjectPicture({ thumbnail, alt, noPicture }: ProjectPictureProps): ReactNode {
  if (thumbnail === null) {
    return (
      <div className="planet-picture is-empty">
        <Icon name="image" />
        <span>{noPicture}</span>
      </div>
    );
  }
  return <img className="planet-picture" src={thumbnail} alt={alt} />;
}

type TagListProps = { tags: readonly string[]; label: string; most?: number };

/** A project's tags as small boxes. Only the first `most` show, so a card keeps one row. */
export function TagList({ tags, label, most = tags.length }: TagListProps): ReactNode {
  if (tags.length === 0) return null;
  return (
    <ul className="planet-tags" aria-label={label}>
      {tags.slice(0, most).map((tag) => (
        <li key={tag}>{tag}</li>
      ))}
    </ul>
  );
}
