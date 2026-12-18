import type { Registry } from '@rbs/kernel';
import type { ReactNode } from 'react';
import { Icon, pluginIcon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { listPieces } from '../window/piece-order';
import type { PlacedPiece } from '../window/piece-order';
import { PieceBoundary } from '../window/PieceBoundary';
import type { PieceParts } from '../window/PieceView';

type TileProps = {
  icon: IconName;
  title: string;
  about?: string;
  isMain?: boolean;
  press: () => void;
};

/** One large Home button: an icon in a tile, its title, and a line about it. */
export function HomeTile({ icon, title, about, isMain = false, press }: TileProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-home-tile"
      data-main={isMain ? true : undefined}
      onClick={press}
    >
      <span className="rbs-home-tile-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className="rbs-home-tile-words">
        <span className="rbs-home-tile-title">{title}</span>
        {about !== undefined && <span className="rbs-home-meta">{about}</span>}
      </span>
    </button>
  );
}

// A piece with `act` is a tile that leaves Home first, so what it opens is in view. Its view draws as well.
function PluginTile({
  placed,
  parts,
  leave,
}: {
  placed: PlacedPiece;
  parts: PieceParts;
  leave: () => void;
}) {
  const { act, icon, label, about, view: View } = placed.piece;
  const api = parts.kernel.apiFor(placed.plugin);
  return (
    <PieceBoundary failedLabel={parts.findText('window.pieceFailed')}>
      {act !== undefined && (
        <HomeTile
          icon={pluginIcon(icon)}
          title={parts.findText(label)}
          about={about === undefined ? undefined : parts.findText(about)}
          press={() => {
            leave();
            act(api);
          }}
        />
      )}
      {View !== undefined && <View api={api} />}
    </PieceBoundary>
  );
}

/** The plugins' tiles in the `home` space, in order. */
export function PluginTiles(props: {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  leave: () => void;
}): ReactNode {
  return listPieces(props.registry, 'home').map((placed) => (
    <PluginTile key={placed.fullName} placed={placed} parts={props.parts} leave={props.leave} />
  ));
}
