import { useId } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ExampleProject } from './example-groups';

type ExampleCardsProps = {
  title: string;
  examples: readonly ExampleProject[];
  findText: FindText;
  isOpening: boolean;
  open: (example: ExampleProject) => void;
};

// The title names the card, so its picture has no words of its own.
function CardPicture({ picture }: { picture: string | undefined }) {
  return (
    <span className="rbs-example-picture">
      {picture === undefined ? (
        <Icon name="examples" />
      ) : (
        <img src={picture} alt={''} loading="lazy" decoding="async" width={320} height={240} />
      )}
    </span>
  );
}

/** One heading with its examples under it, each a card with a picture. */
export function ExampleCards(props: ExampleCardsProps): ReactNode {
  const { title, examples, findText, isOpening, open } = props;
  const titleId = useId();
  return (
    <section className="rbs-example-group" aria-labelledby={titleId}>
      <h3 id={titleId}>{title}</h3>
      <ul>
        {examples.map((example) => (
          <li key={example.title}>
            <button
              type="button"
              className="rbs-example-card"
              disabled={isOpening}
              onClick={() => {
                open(example);
              }}
            >
              <CardPicture picture={example.picture} />
              <span className="rbs-example-title">{example.title}</span>
              {example.hasMissingBlocks && (
                <span className="rbs-examples-missing">
                  {findText('window.examples.missingBlocks')}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
