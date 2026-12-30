import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { openProjectEntry } from '../planet-address';
import { isPageShown } from '../shown-screens';
import { FIRST_QUERY } from './explore';
import { PlanetMenu } from './planet-menu';
import { PlanetDialog } from './planet-dialogs';
import type { Dialog } from './planet-dialogs';
import { PlanetPage } from './planet-page';
import { SignInDialog } from './sign-in-dialog';
import { usePlanet } from './use-planet';
import type { Planet } from './use-planet';
import './planet-page.css';
import './planet-cards.css';
import './planet-sheets.css';
import './planet-account.css';
import './planet-playlists.css';

// The dialog open over Planet. Going to another page, or closing this one, closes it too.
function useOpenDialog(planet: Planet) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { shown } = planet;
  const isPageOpen = isPageShown(shown);
  const isListOpen = isPageOpen && shown !== 'playlist';
  const playlistShown = shown === 'playlist' ? planet.playlist : null;
  useEffect(() => {
    if (!isPageOpen) setDialog(null);
  }, [isPageOpen]);
  useEffect(() => {
    setDialog(null);
  }, [playlistShown]);
  useEffect(() => {
    // The first time Planet's lists open in this browser, How it works shows once. Someone who came by a playlist's
    // link came to see that.
    if (isListOpen && !planet.memory.hasSeenTutorial) setDialog({ kind: 'tutorial' });
  }, [isListOpen]);
  // Add to playlist opens over the project, and gives it back.
  const isProjectOpen = dialog?.kind === 'viewer' || dialog?.kind === 'addToPlaylist';
  useEffect(() => {
    if (!isProjectOpen) return undefined;
    return openProjectEntry(() => {
      setDialog(null);
    });
  }, [isProjectOpen]);
  return [dialog, setDialog] as const;
}

/** Planet's view: its menu, the Planet page and their dialogs, while each shows. Planet… in the project menu opens it. */
export function PlanetPiece({ api }: PieceProps): ReactNode {
  const planet = usePlanet(api);
  const [dialog, setDialog] = useOpenDialog(planet);
  const [query, setQuery] = useState(FIRST_QUERY);
  const signIn = useSyncExternalStore(planet.state.subscribe, planet.state.readSignIn);
  const { shown } = planet;
  const isPageOpen = isPageShown(shown);
  useEffect(() => {
    // The words of an earlier task are out of date here.
    planet.hush();
    // Each time it opens, Explore starts at the newest projects of everyone.
    if (!isPageOpen) setQuery(FIRST_QUERY);
  }, [isPageOpen]);
  const showMaker = (maker: string) => {
    planet.hush();
    planet.state.show('explore');
    setQuery({ ...FIRST_QUERY, maker });
  };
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
          showMaker={showMaker}
        />
      )}
      {dialog !== null && (
        <PlanetDialog planet={planet} dialog={dialog} ask={setDialog} showMaker={showMaker} />
      )}
      {signIn !== null && <SignInDialog planet={planet} then={signIn.then} />}
    </>
  );
}
