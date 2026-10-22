import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { findSoundStatus } from './sound-status';

/** The status bar piece: "Loading sounds…", "Tap to turn on sound", or nothing (07 §10.1, §11). */
export function SoundHint({ api }: PieceProps): ReactNode {
  const status = findSoundStatus(api);
  const hint = useSyncExternalStore(status.subscribe, status.hint);
  if (hint === 'none') return null;
  return <span role="status">{api.text.find(`hints.${hint}`)}</span>;
}
