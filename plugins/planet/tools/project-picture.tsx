import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';

type ProjectPictureProps = { src: string | null; alt: string; noPicture: string };

/** A project's picture in the stage's shape, 4 by 3, or a quiet stand-in while it has none. */
export function ProjectPicture({ src, alt, noPicture }: ProjectPictureProps): ReactNode {
  if (src === null) {
    return (
      <span className="planet-picture is-empty">
        <Icon name="image" />
        <span>{noPicture}</span>
      </span>
    );
  }
  return <img className="planet-picture" src={src} alt={alt} />;
}

type TagListProps = { tags: readonly string[]; label: string };

/** A project's tags as small quiet boxes. */
export function TagList({ tags, label }: TagListProps): ReactNode {
  if (tags.length === 0) return null;
  return (
    <ul className="planet-tags" aria-label={label}>
      {tags.map((tag) => (
        <li key={tag}>{tag}</li>
      ))}
    </ul>
  );
}
