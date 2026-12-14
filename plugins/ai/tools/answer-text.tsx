import type { ReactNode } from 'react';
import { readAnswer } from '../answer-parts';
import type { AnswerWords } from '../answer-parts';

function Words({ words }: { words: AnswerWords[] }) {
  return words.map((part, index) =>
    part.isBold ? <strong key={index}>{part.text}</strong> : <span key={index}>{part.text}</span>,
  );
}

/** A model's answer as paragraphs and lists. React writes it as text, so nothing in it can run. */
export function AnswerText({ text }: { text: string }): ReactNode {
  return (
    <div className="ai-answer">
      {readAnswer(text).map((part, index) =>
        part.kind === 'list' ? (
          <ul key={index}>
            {part.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Words words={item} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>
            <Words words={part.words} />
          </p>
        ),
      )}
    </div>
  );
}
