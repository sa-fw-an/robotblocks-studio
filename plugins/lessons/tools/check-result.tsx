import { useId } from 'react';
import type { ReactNode } from 'react';
import type { CheckResult } from '../check-work';

type Find = (key: string) => string;

/** What the last check said: its title and lines, in a card under the action bar. */
export function CheckResultCard({ result }: { result: CheckResult }): ReactNode {
  return (
    <section className="rbs-tool-card rbs-lessons-result" data-kind={result.kind}>
      <h4>{result.title}</h4>
      {result.lines.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
    </section>
  );
}

type JournalPromptProps = {
  find: Find;
  text: string;
  setText: (text: string | undefined) => void;
  save: (text: string) => void;
  skip: () => void;
};

/** After a lesson is done: asks for one small memory for the journal. Writing is never required. */
export function JournalPrompt(props: JournalPromptProps): ReactNode {
  const { find, text, setText, save } = props;
  const skip = () => {
    setText(undefined);
    props.skip();
  };
  const boxId = useId();
  return (
    <form
      className="rbs-tool-card rbs-lessons-prompt"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() === '') skip();
        else {
          save(text.trim());
          setText(undefined);
        }
      }}
    >
      <h4 className="rbs-tool-heading">{find('prompt.kicker')}</h4>
      <p>{find('prompt.text')}</p>
      <label className="rbs-tool-field" htmlFor={boxId}>
        {find('prompt.question')}
        <textarea
          id={boxId}
          rows={3}
          value={text}
          placeholder={find('prompt.placeholder')}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      <div className="rbs-lessons-row">
        <button type="submit">{find('prompt.save')}</button>
        <button type="button" className="rbs-tool-quiet" onClick={skip}>
          {find('prompt.skip')}
        </button>
      </div>
    </form>
  );
}
