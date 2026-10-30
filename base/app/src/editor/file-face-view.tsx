import type { CSSProperties } from 'react';
import { Icon, ROW_HEIGHT } from '@rbs/plugin-api';
import { FILE_ICON_GAP, FILE_ICON_SIZE } from './file-face';
import type { FileFace } from './file-face';
import { shortText } from './slot-text';

/** A file slot's inside: what it wants while empty, or the chosen file's name, after its kind's icon (08 §4.2).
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
      {face.icon === undefined ? null : <Icon name={face.icon} />}
      {shortText(fullText)}
    </span>
  );
}
