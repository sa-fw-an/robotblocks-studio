import type { ReactNode, RefCallback } from 'react';

// `undefined` while the picture loads, and `null` when there is none.
type ProjectPictureProps = {
  src: string | null | undefined;
  // Marks where the picture will be, for one fetched only once it is seen.
  place?: RefCallback<HTMLElement>;
  // Left out when the title is beside the picture and says the same.
  alt?: string;
  children: ReactNode;
};

/** A project's picture in the stage's shape, 4 by 3, or `children` when it has none. */
export function ProjectPicture({ src, place, alt = '', children }: ProjectPictureProps): ReactNode {
  if (src === undefined) return <span ref={place} className="planet-picture" />;
  if (src === null) return children;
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
