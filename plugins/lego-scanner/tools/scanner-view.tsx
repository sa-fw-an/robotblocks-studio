import { useRef } from 'react';
import type { ReactNode } from 'react';
import { ToolStatusLine } from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';
import '../lego-scanner.css';
import { NoteGrid } from './note-grid';
import { ColumnChoice, ScannerToolbar } from './scanner-toolbar';
import { useScanner } from './use-scanner';

/** The Lego Scanner: a photo of coloured bricks read as notes on a grid, to fix by hand, hear and save as an action. */
export function ScannerView(props: ToolProps): ReactNode {
  const { api } = props;
  const scanner = useScanner(props);
  const tool = useRef<HTMLDivElement>(null);
  return (
    <div className="rbs-tool-recipe" ref={tool}>
      <ScannerToolbar api={api} scanner={scanner} tool={tool} />
      <div className="rbs-tool-recipe-body lego-scanner-body">
        <ColumnChoice api={api} scanner={scanner} />
        <NoteGrid api={api} scanner={scanner} />
      </div>
      <ToolStatusLine words={api.text.find(scanner.message)} />
    </div>
  );
}
