import type { ReactNode } from 'react';
import { ProjectCover } from './project-cover';

// `undefined` while the picture loads, and `null` when there is none.
type ProjectPictureProps = { src: string | null | undefined; alt: string; repoName: string };

/** A project's picture in the stage's shape, 4 by 3, or its cover when it has none. */
export function ProjectPicture({ src, alt, repoName }: ProjectPictureProps): ReactNode {
  if (src === undefined) return <span className="planet-picture" />;
  if (src === null) return <ProjectCover name={repoName} />;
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
