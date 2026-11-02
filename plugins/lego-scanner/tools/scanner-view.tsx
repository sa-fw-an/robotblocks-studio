import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import '../lego-scanner.css';
import { NoteGrid } from './note-grid';
import { ScannerToolbar } from './scanner-toolbar';
import { useScanner } from './use-scanner';

/** The Lego Scanner: a photo of coloured bricks read as notes on a grid, to fix by hand, hear and save as an action. */
export function ScannerView(props: ToolProps): ReactNode {
  const { api } = props;
  const scanner = useScanner(props);
  return (
    <div className="rbs-tool-stack">
      <ScannerToolbar api={api} scanner={scanner} />
      <p role="status" style={{ margin: 0 }}>
        {api.text.find(scanner.message)}
      </p>
      <NoteGrid api={api} scanner={scanner} />
    </div>
  );
}
