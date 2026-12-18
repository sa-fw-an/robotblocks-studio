import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { lessonKey } from '../lesson';
import type { HelpCard, Lesson } from '../lesson';

type Find = (key: string) => string;

function OpenCard(props: {
  lesson: Lesson;
  card: HelpCard;
  id: string;
  find: Find;
  close: () => void;
}) {
  const { lesson, card, id, find } = props;
  const key = (field: string) => lessonKey(lesson, `help.${card.name}.${field}`);
  return (
    <div id={id} className="rbs-tool-card rbs-lessons-hint">
      <h5>{find(key('title'))}</h5>
      <p>{find(key('text'))}</p>
      {card.hasWhy && (
        <p>
          <strong>{find('lesson.why')}</strong> {find(key('why'))}
        </p>
      )}
      <button type="button" className="rbs-tool-quiet" onClick={props.close}>
        {find('lesson.closeCard')}
      </button>
    </div>
  );
}

/** The lesson's hint buttons. Pressing one opens its card under the row; pressing it again closes it. */
export function HelpCards({ lesson, find }: { lesson: Lesson; find: Find }): ReactNode {
  const [openName, setOpenName] = useState<string | undefined>(undefined);
  const cardId = useId();
  const openCard = lesson.help.find((card) => card.name === openName);
  return (
    <div className="rbs-tool-section">
      <div className="rbs-lessons-hints">
        {lesson.help.map((card) => (
          <button
            key={card.name}
            type="button"
            aria-expanded={card.name === openName}
            aria-controls={card.name === openName ? cardId : undefined}
            onClick={() => {
              setOpenName(card.name === openName ? undefined : card.name);
            }}
          >
            {find(lessonKey(lesson, `help.${card.name}.title`))}
          </button>
        ))}
      </div>
      {openCard !== undefined && (
        <OpenCard
          lesson={lesson}
          card={openCard}
          id={cardId}
          find={find}
          close={() => {
            setOpenName(undefined);
          }}
        />
      )}
    </div>
  );
}
