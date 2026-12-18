import type { ReactNode } from 'react';
import { lessonKey } from '../lesson';
import type { Lesson, Part } from '../lesson';

type Find = (key: string) => string;

// Lines next to each other form one list, so a story is read as headings, paragraphs, lists and maps.
type Piece = { kind: 'one'; part: Part } | { kind: 'list'; keys: string[] };

function groupParts(parts: readonly Part[]): Piece[] {
  const pieces: Piece[] = [];
  for (const part of parts) {
    const last = pieces.at(-1);
    if (part.kind !== 'item') pieces.push({ kind: 'one', part });
    else if (last?.kind === 'list') last.keys.push(part.key);
    else pieces.push({ kind: 'list', keys: [part.key] });
  }
  return pieces;
}

function SongMap({ words }: { words: readonly string[] }): ReactNode {
  return (
    <ol className="rbs-lessons-map">
      {words.map((word, index) => (
        <li key={index}>{word}</li>
      ))}
    </ol>
  );
}

function OnePart({ lesson, part, find }: { lesson: Lesson; part: Part; find: Find }): ReactNode {
  if (part.kind === 'map') return <SongMap words={part.words} />;
  const words = find(lessonKey(lesson, part.key));
  if (part.kind === 'heading') return <h4 className="rbs-tool-heading">{words}</h4>;
  return <p>{words}</p>;
}

/** A lesson's story and mission, in the order the lesson tells it. */
export function LessonStory({ lesson, find }: { lesson: Lesson; find: Find }): ReactNode {
  return (
    <div className="rbs-lessons-story">
      {groupParts(lesson.parts).map((piece, index) =>
        piece.kind === 'one' ? (
          <OnePart key={index} lesson={lesson} part={piece.part} find={find} />
        ) : (
          <ul key={index}>
            {piece.keys.map((key) => (
              <li key={key}>{find(lessonKey(lesson, key))}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}
