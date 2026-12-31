import type { ReactNode } from 'react';
import { readAnswer } from '../answer-parts';
import type { AnswerPart, AnswerWords } from '../answer-parts';

/** What pressing a word that names blocks does, or undefined when the word names none. */
export type LinkBlocks = (words: string) => (() => void) | undefined;

type WordsProps = { words: AnswerWords[]; linkBlocks: LinkBlocks; linkTip: string };

// A bold word that names blocks in the project is a button that shows them in the workspace.
function Words({ words, linkBlocks, linkTip }: WordsProps) {
  return words.map((part, index) => {
    if (part.isCode) return <code key={index}>{part.text}</code>;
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

type PartProps = Omit<WordsProps, 'words'> & { part: AnswerPart };

function Part({ part, ...links }: PartProps) {
  if (part.kind === 'paragraph') {
    return (
      <p>
        <Words words={part.words} {...links} />
      </p>
    );
  }
  if (part.kind === 'code') {
    return (
      <pre className="ai-made-text" tabIndex={0}>
        {part.text}
      </pre>
    );
  }
  const items = part.items.map((item, index) => (
    <li key={index}>
      <Words words={item} {...links} />
    </li>
  ));
  return part.kind === 'steps' ? <ol start={part.start}>{items}</ol> : <ul>{items}</ul>;
}

type AnswerTextProps = { text: string; linkBlocks: LinkBlocks; linkTip: string };

/** A model's answer as paragraphs, lists and code blocks. React writes it as text, so nothing in it can run. */
export function AnswerText({ text, linkBlocks, linkTip }: AnswerTextProps): ReactNode {
  return (
    <div className="ai-answer">
      {readAnswer(text).map((part, index) => (
        <Part key={index} part={part} linkBlocks={linkBlocks} linkTip={linkTip} />
      ))}
    </div>
  );
}
