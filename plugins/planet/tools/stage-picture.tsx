import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { makeThumbnail } from '../thumbnail';

/** The picture of the stage for a dialog: still being made, or made (null: none). */
export type Picture = { kind: 'making' } | { kind: 'made'; thumbnail: string | null };

/** Makes the picture once as a dialog opens. A project that fails to run still shares, with no picture. */
export function usePicture(api: PluginApi): Picture {
  const [picture, setPicture] = useState<Picture>({ kind: 'making' });
  useEffect(() => {
    let isShown = true;
    const show = (thumbnail: string | null) => {
      if (isShown) setPicture({ kind: 'made', thumbnail });
    };
    makeThumbnail(api, api.program.read()).then(show, () => {
      show(null);
    });
    return () => {
      isShown = false;
    };
  }, [api]);
  return picture;
}

/** The picture a dialog sends, with a line that says what it shows, or why there is none yet. */
export function PicturePreview({ api, picture }: { api: PluginApi; picture: Picture }): ReactNode {
  const find = (key: string) => api.text.find(`picture.${key}`);
  if (picture.kind === 'making') return <p className="planet-quiet">{find('making')}</p>;
  if (picture.thumbnail === null) return <p className="planet-quiet">{find('none')}</p>;
  return (
    <figure className="planet-preview">
      <img src={picture.thumbnail} alt={find('alt')} />
      <figcaption>{find('made')}</figcaption>
    </figure>
  );
}
