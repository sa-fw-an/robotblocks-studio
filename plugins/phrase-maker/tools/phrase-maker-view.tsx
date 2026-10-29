import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { clearMarks } from '../grid';
import { sortRows } from '../sort-rows';
import '../phrase-maker.css';
import { AddRowBar } from './add-row-bar';
import { EditBar } from './edit-bar';
import { GridTable } from './grid-table';
import { usePhraseGrid } from './use-phrase-grid';

type ToolbarProps = {
  words: (key: string) => string;
  isPlaying: boolean;
  onPlay: () => void;
  onSave: () => void;
  onSort: () => void;
  onClear: () => void;
  onExport: () => void;
};

function Toolbar(props: ToolbarProps): ReactNode {
  const { words } = props;
  return (
    <div className="phrase-maker-toolbar">
      <button type="button" aria-pressed={props.isPlaying} onClick={props.onPlay}>
        {words(props.isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" className="is-main" onClick={props.onSave}>
        {words('save')}
      </button>
      <button type="button" onClick={props.onSort}>
        {words('sort')}
      </button>
      <button type="button" onClick={props.onClear}>
        {words('clear')}
      </button>
      <button type="button" onClick={props.onExport}>
        {words('export')}
      </button>
    </div>
  );
}

/** The Phrase Maker: mark cells in a grid of pitches by notes, hear it, and save it as an action of notes. */
export function PhraseMakerView({ api, toolWindow }: ToolProps): ReactNode {
  const phrase = usePhraseGrid(api, toolWindow);
  const { grid, preview } = phrase;
  const words = (key: string) => api.text.find(`tool.${key}`);
  return (
    <div className="phrase-maker">
      <Toolbar
        words={words}
        isPlaying={preview.isPlaying}
        onPlay={() => {
          if (preview.isPlaying) preview.stop();
          else preview.play(grid);
        }}
        onSave={phrase.save}
        onSort={() => {
          phrase.change(sortRows(grid), undefined);
        }}
        onClear={() => {
          phrase.change(clearMarks(grid));
        }}
        onExport={phrase.exportPage}
      />
      <AddRowBar grid={grid} words={words} hasDrums={phrase.isDrumsOn} onChange={phrase.change} />
      <GridTable
        grid={grid}
        selection={phrase.selection}
        playingColumn={preview.playingColumn}
        words={words}
        onToggle={phrase.toggle}
        onSelect={phrase.setSelection}
      />
      <EditBar grid={grid} selection={phrase.selection} words={words} onChange={phrase.change} />
    </div>
  );
}
