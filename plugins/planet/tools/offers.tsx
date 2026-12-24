import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { readToken } from '../own-projects';
import { changeMine } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import type { Offer } from '../read-versions';
import { fetchOffers } from '../version-calls';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { offerName } from './offer-tasks';
import { sayWhen } from './relative-time';
import type { Planet } from './use-planet';

// The open offers, or null while nobody knows: they load, or Planet gave no answer.
function useOffers(planet: Planet, repoName: string): Offer[] | null {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  // Read again after each task, since one may have turned an offer down.
  useEffect(() => {
    if (planet.isBusy) return undefined;
    let isShown = true;
    void fetchOffers(planet.server, repoName, readToken(planet.state)).then((answer) => {
      if (!isShown || !answer.isOk) return;
      const open = answer.value;
      setOffers(open);
      planet.state.remember((memory) =>
        changeMine(memory, repoName, (mine) => ({ ...mine, offers: open.length })),
      );
    });
    return () => {
      isShown = false;
    };
  }, [planet.server, planet.state, repoName, planet.isBusy]);
  return offers;
}

// Who offered it and when, or only when while the maker is unknown.
function sayFrom(planet: Planet, offer: Offer): string {
  const when = sayWhen(planet.api, offer.created);
  if (offer.maker === '') return when;
  return planet.api.text
    .find('offers.by')
    .replace('{maker}', () => offer.maker)
    .replace('{when}', when);
}

type OfferProps = { planet: Planet; target: MyProject; offer: Offer };

function OfferRow({ planet, target, offer }: OfferProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`offers.${key}`);
  const name = offerName(planet.api, offer);
  const open: Action = {
    words: find('open'),
    look: 'is-small',
    act: () => {
      planet.openOffer(target, offer);
    },
  };
  const close: Action = {
    words: find('close'),
    look: 'is-small is-quiet',
    act: () => {
      planet.closeOffer(target, offer);
    },
  };
  return (
    <li>
      <div>
        <strong>{name}</strong>
        <span className="planet-quiet">{sayFrom(planet, offer)}</span>
      </div>
      <ActionButtons
        className="planet-moment-actions"
        label={name}
        actions={[open, close]}
        isBusy={planet.isBusy}
      />
    </li>
  );
}

/** The changes others offered to a project of mine, from their remixes, each to open and look at, or turn down. */
export function Offers({ planet, target }: { planet: Planet; target: MyProject }): ReactNode {
  const offers = useOffers(planet, target.repoName);
  if (offers === null) return null;
  const find = (key: string) => planet.api.text.find(`offers.${key}`);
  return (
    <section className="planet-offers" aria-label={find('title')}>
      <h4>{find('title')}</h4>
      {offers.length === 0 && <p className="planet-quiet">{find('none')}</p>}
      <ul>
        {offers.map((offer) => (
          <OfferRow key={offer.number} planet={planet} target={target} offer={offer} />
        ))}
      </ul>
    </section>
  );
}
