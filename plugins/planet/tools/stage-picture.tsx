import type { ReactNode } from 'react';
import type { PluginApi, Project } from '@rbs/plugin-api';
import { makeThumbnail } from '../thumbnail';
import { usePromised } from './use-promised';

// Undefined while it is made, null when there is none.
type Picture = string | null | undefined;

/** Makes the picture of what `read` gives once as a dialog opens. A project that can't be read or run goes with none. */
export function usePicture(api: PluginApi, read: () => Promise<Project | null>): Picture {
  const make = async () => {
    const project = await read();
    return project === null ? null : makeThumbnail(api, project);
  };
  return usePromised(make, 'picture');
}

/** The picture a dialog sends, with a line that says what it shows, or why there is none yet. */
export function PicturePreview({ api, picture }: { api: PluginApi; picture: Picture }): ReactNode {
  const find = (key: string) => api.text.find(`picture.${key}`);
  if (picture === undefined) return <p className="planet-quiet">{find('making')}</p>;
  if (picture === null) return <p className="planet-quiet">{find('none')}</p>;
  return (
    <figure className="planet-preview">
      <img src={picture} alt={find('alt')} />
      <figcaption>{find('made')}</figcaption>
    </figure>
  );
}
