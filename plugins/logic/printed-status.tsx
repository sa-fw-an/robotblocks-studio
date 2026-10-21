import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps } from '@rbs/plugin-api';
import { findPrintedLine } from './printed-line';

/** The status bar piece: the last text a `print` block showed (11 §5.1). */
export function PrintedStatus({ api }: PieceProps): ReactNode {
  const line = findPrintedLine(api);
  const text = useSyncExternalStore(line.subscribe, line.read);
  return <span>{text}</span>;
}
