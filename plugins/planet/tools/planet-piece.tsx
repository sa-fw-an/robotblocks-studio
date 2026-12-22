import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { PlanetMenu } from './planet-menu';
import { PlanetDialog } from './planet-dialogs';
import type { Dialog } from './planet-dialogs';
import { PlanetPage } from './planet-page';
import { usePlanet } from './use-planet';
import './planet-page.css';
import './planet-cards.css';
import './planet-sheets.css';

/** Planet's view: its menu, the Planet page and their dialogs, while each shows. Planet… in the project menu opens it. */
export function PlanetPiece({ api }: PieceProps): ReactNode {
  const planet = usePlanet(api);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { shown } = planet;
  const isPageOpen = shown === 'explore' || shown === 'mine';
  // The first time Planet opens in this browser, How it works shows once.
  useEffect(() => {
    if (isPageOpen && !planet.memory.hasSeenTutorial) setDialog({ kind: 'tutorial' });
  }, [isPageOpen]);
  return (
    <>
      {shown === 'menu' && <PlanetMenu planet={planet} ask={setDialog} />}
      {isPageOpen && <PlanetPage planet={planet} screen={shown} ask={setDialog} />}
      {dialog !== null && <PlanetDialog planet={planet} dialog={dialog} ask={setDialog} />}
    </>
  );
}
