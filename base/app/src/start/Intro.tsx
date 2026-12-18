import './intro.css';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Registry } from '@rbs/kernel';
import { listPieces } from '../window/piece-order';
import type { PieceParts } from '../window/PieceView';
import { FilmIntro } from './FilmIntro';
import { StillIntro } from './StillIntro';

type IntroProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  // Runs once the next screen may go in underneath. The intro stays on top until `finish`.
  handOver: () => void;
  finish: () => void;
};

/** The intro on a first visit: the first plugin intro in the `intro` space, or the still title screen when no
    plugin gives one or it cannot play. */
export function Intro({ registry, parts, handOver, finish }: IntroProps): ReactNode {
  const [hasFailed, setHasFailed] = useState(false);
  const placed = listPieces(registry, 'intro').find(({ piece }) => piece.intro !== undefined);
  const intro = placed?.piece.intro;
  if (placed === undefined || intro === undefined || hasFailed) {
    return (
      <StillIntro
        findText={parts.findText}
        finish={() => {
          handOver();
          finish();
        }}
      />
    );
  }
  return (
    <FilmIntro
      intro={intro}
      api={parts.kernel.apiFor(placed.plugin)}
      findText={parts.findText}
      fail={() => {
        setHasFailed(true);
      }}
      handOver={handOver}
      finish={finish}
    />
  );
}
