import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { GlobeMenu } from './globe-menu';
import { PlanetDialog } from './planet-dialogs';
import type { Dialog } from './planet-dialogs';
import { PlanetPage } from './planet-page';
import { usePlanet } from './use-planet';
import './planet-page.css';
import './planet-cards.css';
import './planet-sheets.css';

/** The globe piece's view: its menu, the Planet page and their dialogs, while each shows. The base draws the globe button. */
export function PlanetPiece({ api }: PieceProps): ReactNode {
  const planet = usePlanet(api);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { shown } = planet;
  return (
    <>
      {shown === 'menu' && <GlobeMenu planet={planet} ask={setDialog} />}
      {(shown === 'explore' || shown === 'mine') && (
        <PlanetPage planet={planet} screen={shown} ask={setDialog} />
      )}
      {dialog !== null && <PlanetDialog planet={planet} dialog={dialog} ask={setDialog} />}
    </>
  );
}
