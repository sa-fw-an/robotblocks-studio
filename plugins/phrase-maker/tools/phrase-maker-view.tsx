import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { clearMarks } from '../grid';
import { sortRows } from '../sort-rows';
import '../phrase-maker.css';
import { AddRowBar } from './add-row-bar';
import { EditBar } from './edit-bar';
import { GridTable } from './grid-table';
import { usePhraseGrid } from './use-phrase-grid';

type Phrase = ReturnType<typeof usePhraseGrid>;

function Toolbar({ phrase, words }: { phrase: Phrase; words: (key: string) => string }): ReactNode {
  const { grid, preview } = phrase;
  return (
    <div className="phrase-maker-toolbar">
      <button
        type="button"
        aria-pressed={preview.isPlaying}
        onClick={() => {
          if (preview.isPlaying) preview.stop();
          else preview.play(grid);
        }}
      >
        {words(preview.isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" className="is-main" onClick={phrase.save}>
        {words('save')}
      </button>
      <button
        type="button"
        onClick={() => {
          phrase.change(sortRows(grid), undefined);
        }}
      >
        {words('sort')}
      </button>
      <button
        type="button"
        onClick={() => {
          phrase.change(clearMarks(grid));
        }}
      >
        {words('clear')}
      </button>
      <button type="button" onClick={phrase.exportPage}>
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
      <Toolbar phrase={phrase} words={words} />
      <AddRowBar
        grid={grid}
        words={words}
        hasDrums={phrase.drums.length > 0}
        onChange={phrase.change}
      />
      <GridTable
        grid={grid}
        selection={phrase.selection}
        playingColumn={preview.playingColumn}
        words={words}
        onToggle={phrase.toggle}
        onSelect={phrase.setSelection}
      />
      <EditBar
        grid={grid}
        selection={phrase.selection}
        drums={phrase.drums}
        words={words}
        onChange={phrase.change}
      />
    </div>
  );
}
