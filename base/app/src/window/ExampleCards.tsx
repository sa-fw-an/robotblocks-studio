import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ExampleProject } from './example-groups';

type ExampleCardsProps = {
  title: string;
  examples: readonly ExampleProject[];
  findText: FindText;
  // One was picked, so the others wait.
  isAsked: boolean;
  // The one whose file is loading.
  openingTitle: string | undefined;
  open: (example: ExampleProject) => void;
};

type CardPictureProps = { picture: string | undefined; openingWords: string | undefined };

// The title names the card, so its picture has no words of its own. Offline, one this browser hasn't kept can't load.
function CardPicture({ picture, openingWords }: CardPictureProps) {
  const [isBroken, setIsBroken] = useState(false);
  return (
    <span className="rbs-example-picture">
      {picture === undefined || isBroken ? (
        <Icon name="examples" />
      ) : (
        <img
          src={picture}
          alt={''}
          loading="lazy"
          decoding="async"
          width={320}
          height={240}
          onError={() => {
            setIsBroken(true);
          }}
        />
      )}
      {openingWords !== undefined && <span className="rbs-example-opening">{openingWords}</span>}
    </span>
  );
}

/** One heading with its examples under it, each a card with a picture. */
export function ExampleCards(props: ExampleCardsProps): ReactNode {
  const { title, examples, findText, isAsked, openingTitle, open } = props;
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
              disabled={isAsked}
              aria-busy={example.title === openingTitle}
              onClick={() => {
                open(example);
              }}
            >
              <CardPicture
                picture={example.picture}
                openingWords={
                  example.title === openingTitle ? findText('window.examples.opening') : undefined
                }
              />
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
