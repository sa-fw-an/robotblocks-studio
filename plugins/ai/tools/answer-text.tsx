import type { ReactNode } from 'react';
import { readAnswer } from '../answer-parts';
import type { AnswerWords } from '../answer-parts';

/** What pressing a word that names blocks does, or undefined when the word names none. */
export type LinkBlocks = (words: string) => (() => void) | undefined;

type WordsProps = { words: AnswerWords[]; linkBlocks: LinkBlocks; linkTip: string };

// A bold word that names blocks in the project is a button that shows them in the workspace.
function Words({ words, linkBlocks, linkTip }: WordsProps) {
  return words.map((part, index) => {
    if (!part.isBold) return <span key={index}>{part.text}</span>;
    const show = linkBlocks(part.text);
    if (show === undefined) return <strong key={index}>{part.text}</strong>;
    return (
      <button key={index} type="button" className="ai-block-link" title={linkTip} onClick={show}>
        {part.text}
      </button>
    );
  });
}

type AnswerTextProps = { text: string; linkBlocks: LinkBlocks; linkTip: string };

/** A model's answer as paragraphs and lists. React writes it as text, so nothing in it can run. */
export function AnswerText({ text, linkBlocks, linkTip }: AnswerTextProps): ReactNode {
  return (
    <div className="ai-answer">
      {readAnswer(text).map((part, index) =>
        part.kind === 'list' ? (
          <ul key={index}>
            {part.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Words words={item} linkBlocks={linkBlocks} linkTip={linkTip} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>
            <Words words={part.words} linkBlocks={linkBlocks} linkTip={linkTip} />
          </p>
        ),
      )}
    </div>
  );
}
