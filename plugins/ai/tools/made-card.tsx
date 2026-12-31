import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { PutWay } from '../../code/services';

type MadeCardProps = {
  api: PluginApi;
  // The made thing as text, like a program or a tune in ABC notation.
  text: string;
  textLabel: string;
  showWords: string;
  // Words that say why it can't be put in the project, if it can't.
  problem?: string;
  // True once it is in the project: the card then says so instead of offering it again.
  isPut: boolean;
  // Asked at the press: a project with blocks first asks where it goes.
  asksWhere: () => boolean;
  onPut: (way: PutWay) => void;
  // More buttons beside Show, like Play the tune.
  more?: ReactNode;
};

type WhereProps = { api: PluginApi; answer: (way: PutWay | undefined) => void };

// Asked in the card, beside what it is about: replace the blocks, add beside them, or not now.
function WhereQuestion({ api, answer }: WhereProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <div className="ai-where" role="group" aria-label={find('put.where')}>
      <p>{find('put.where')}</p>
      <div className="rbs-tool-row">
        <button
          type="button"
          autoFocus
          onClick={() => {
            answer('replace');
          }}
        >
          {find('put.replace')}
        </button>
        <button
          type="button"
          onClick={() => {
            answer('add');
          }}
        >
          {find('put.add')}
        </button>
        <button
          type="button"
          className="ai-quiet"
          onClick={() => {
            answer(undefined);
          }}
        >
          {find('put.cancel')}
        </button>
      </div>
    </div>
  );
}

type PutPartProps = MadeCardProps & { isAsking: boolean; setIsAsking: (isAsking: boolean) => void };

// The card's first part: Put it in my project, the question where, or the words that say it is in.
function PutPart(props: PutPartProps): ReactNode {
  const { api, isAsking, setIsAsking } = props;
  if (props.isPut) {
    return (
      <p className="ai-done">
        <Icon name="check" />
        {api.text.find('put.done')}
      </p>
    );
  }
  if (isAsking) {
    const answer = (way: PutWay | undefined) => {
      setIsAsking(false);
      if (way !== undefined) props.onPut(way);
    };
    return <WhereQuestion api={api} answer={answer} />;
  }
  const press = () => {
    if (props.asksWhere()) setIsAsking(true);
    else props.onPut('replace');
  };
  return (
    <button type="button" className="rbs-tool-main" onClick={press}>
      <Icon name="blocks" />
      {api.text.find('chat.put')}
    </button>
  );
}

// The made thing as text a keyboard can scroll. It opens below the buttons, so the chat scrolls just enough to show it.
function ShownText({ text, label }: { text: string; label: string }): ReactNode {
  const shownText = useRef<HTMLPreElement>(null);
  useEffect(() => {
    shownText.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <pre ref={shownText} className="ai-made-text" aria-label={label} tabIndex={0} dir="ltr">
      {text}
    </pre>
  );
}

type ShowButtonProps = { words: string; isShown: boolean; setIsShown: (isShown: boolean) => void };

function ShowButton({ words, isShown, setIsShown }: ShowButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="ai-quiet"
      aria-expanded={isShown}
      onClick={() => {
        setIsShown(!isShown);
      }}
    >
      {words}
    </button>
  );
}

type ShownTextButtonProps = { text: string; label: string; showWords: string };

/** A quiet button that shows a made thing as text, and hides it again. */
export function ShownTextButton({ text, label, showWords }: ShownTextButtonProps): ReactNode {
  const [isShown, setIsShown] = useState(false);
  return (
    <>
      <div className="ai-made-row">
        <ShowButton words={showWords} isShown={isShown} setIsShown={setIsShown} />
      </div>
      {isShown && <ShownText text={text} label={label} />}
    </>
  );
}

/** What the AI made, under its message: Put it in my project, and a button that shows it as text. */
export function MadeCard(props: MadeCardProps): ReactNode {
  const [isShown, setIsShown] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  return (
    <div className="ai-made">
      {props.problem !== undefined && <p className="ai-problem">{props.problem}</p>}
      <div className="ai-made-row">
        {props.problem === undefined && (
          <PutPart {...props} isAsking={isAsking} setIsAsking={setIsAsking} />
        )}
        {!isAsking && (
          <ShowButton words={props.showWords} isShown={isShown} setIsShown={setIsShown} />
        )}
        {!isAsking && props.more}
      </div>
      {isShown && <ShownText text={props.text} label={props.textLabel} />}
    </div>
  );
}
