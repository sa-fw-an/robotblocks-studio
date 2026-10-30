import type { CSSProperties } from 'react';
import { Icon, ROW_HEIGHT } from '@rbs/plugin-api';
import type { ProjectAsset } from '@rbs/plugin-api';
import { FILE_ICON_GAP, FILE_ICON_SIZE, THUMBNAIL_SIZE } from './file-face';
import type { FileFace } from './file-face';
import { shortText } from './slot-text';
import { useThumbnail } from './thumbnails';

// Until the picture is read, or when this browser doesn't have it, the slot shows the picture icon.
function Thumbnail({ asset }: { asset: ProjectAsset }) {
  const address = useThumbnail(asset);
  if (address === undefined) return <Icon name="image" />;
  return (
    <img
      className="rbs-file-thumbnail"
      src={address}
      role="presentation"
      decoding="async"
      draggable={false}
      style={{ width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE }}
    />
  );
}

function FaceIcon({ face }: { face: FileFace }) {
  if (face.shows === 'picture') return <Thumbnail asset={face.asset} />;
  return face.icon === undefined ? null : <Icon name={face.icon} />;
}

/** A file slot's inside: what it wants while empty, a picture's thumbnail, or the file's name (08 §4.2).
 * It is a picture only: the slot's own name says the same words to screen readers. */
export function FileFaceView(props: { face: FileFace; fullText: string }) {
  const { face, fullText } = props;
  const className = face.shows === 'wanted' ? 'rbs-file-face is-wanted' : 'rbs-file-face';
  // The CSS sizes the icon from this variable, so its size is set only in file-face.ts.
  const style: CSSProperties & Record<'--rbs-file-icon', string> = {
    height: ROW_HEIGHT,
    gap: FILE_ICON_GAP,
    '--rbs-file-icon': `${String(FILE_ICON_SIZE)}px`,
  };
  return (
    <span aria-hidden="true" className={className} style={style}>
      <FaceIcon face={face} />
      {face.shows === 'picture' ? null : shortText(fullText)}
    </span>
  );
}
