import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { MyProject } from '../planet-memory';
import type { Offer } from '../read-versions';
import { fetchOffers } from '../version-calls';
import { ActionButtons } from './action-buttons';
import { sayWhen } from './relative-time';
import type { Planet } from './use-planet';

// The open offers, or none while they load or when Planet can't be reached: they are not urgent.
function useOffers(planet: Planet, repoName: string): Offer[] {
  const [offers, setOffers] = useState<Offer[]>([]);
  useEffect(() => {
    let isShown = true;
    void fetchOffers(planet.server, repoName).then((answer) => {
      if (isShown && answer.isOk) setOffers(answer.value);
    });
    return () => {
      isShown = false;
    };
  }, [planet.server, repoName]);
  return offers;
}

/** The changes others offered to a project of mine, from their remixes, each to open and look at. */
export function Offers({ planet, target }: { planet: Planet; target: MyProject }): ReactNode {
  const offers = useOffers(planet, target.repoName);
  const find = (key: string) => planet.api.text.find(`offers.${key}`);
  return (
    <section className="planet-offers" aria-label={find('title')}>
      <h4>{find('title')}</h4>
      {offers.length === 0 && <p className="planet-quiet">{find('none')}</p>}
      <ul>
        {offers.map((offer) => (
          <li key={offer.number}>
            <div>
              <strong>{offer.title}</strong>
              <span className="planet-quiet">
                {find('by')
                  .replace('{maker}', offer.maker)
                  .replace('{when}', sayWhen(planet.api, offer.created))}
              </span>
            </div>
            <ActionButtons
              className="planet-moment-actions"
              label={offer.title}
              actions={[
                {
                  words: find('open'),
                  look: 'is-small',
                  act: () => {
                    planet.openOffer(offer);
                  },
                },
              ]}
              isBusy={planet.isBusy}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
