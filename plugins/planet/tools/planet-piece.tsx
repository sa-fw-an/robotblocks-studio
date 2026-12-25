import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { FIRST_QUERY } from './explore';
import { PlanetMenu } from './planet-menu';
import { PlanetDialog } from './planet-dialogs';
import type { Dialog } from './planet-dialogs';
import { PlanetPage } from './planet-page';
import { SignInDialog } from './sign-in-dialog';
import { usePlanet } from './use-planet';
import './planet-page.css';
import './planet-cards.css';
import './planet-sheets.css';
import './planet-account.css';

/** Planet's view: its menu, the Planet page and their dialogs, while each shows. Planet… in the project menu opens it. */
export function PlanetPiece({ api }: PieceProps): ReactNode {
  const planet = usePlanet(api);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [query, setQuery] = useState(FIRST_QUERY);
  const signIn = useSyncExternalStore(planet.state.subscribe, planet.state.readSignIn);
  const { shown } = planet;
  const isPageOpen = shown === 'explore' || shown === 'mine';
  useEffect(() => {
    // The words of an earlier task are out of date here.
    planet.hush();
    // The browser's Back closes the page, and what was open over it goes too. The first time Planet opens in this
    // browser, How it works shows once.
    if (!isPageOpen) setDialog(null);
    else if (!planet.memory.hasSeenTutorial) setDialog({ kind: 'tutorial' });
    // Each time it opens, Explore starts at the newest projects of everyone.
    if (!isPageOpen) setQuery(FIRST_QUERY);
  }, [isPageOpen]);
  return (
    <>
      {shown === 'menu' && <PlanetMenu planet={planet} ask={setDialog} />}
      {isPageOpen && (
        <PlanetPage
          planet={planet}
          screen={shown}
          ask={setDialog}
          query={query}
          search={setQuery}
        />
      )}
      {dialog !== null && (
        <PlanetDialog
          planet={planet}
          dialog={dialog}
          ask={setDialog}
          showMaker={(maker) => {
            setQuery({ ...FIRST_QUERY, maker });
          }}
        />
      )}
      {signIn !== null && <SignInDialog planet={planet} then={signIn.then} />}
    </>
  );
}
