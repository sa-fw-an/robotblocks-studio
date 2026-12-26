import { memo } from 'react';
import type { ReactNode } from 'react';
import type { SongLine } from '../song-lines';

type PlainWordsProps = { title: string; lines: readonly SongLine[] };

function PlainWordsList({ title, lines }: PlainWordsProps): ReactNode {
  return (
    <section className="sing-along-plain" aria-label={title}>
      {lines.map((line) => (
        <p key={line.words[0]?.syllables[0]?.from} dir="auto">
          {line.text}
        </p>
      ))}
    </section>
  );
}

/** All of a voice's words as plain text, for screen readers: they read them at their own pace, and hear nothing change.
 * Drawn again only when the words change, as a song may have hundreds of lines. */
export const PlainWords = memo(PlainWordsList);
