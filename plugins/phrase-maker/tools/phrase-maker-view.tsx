import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';
import { setLyric } from '../grid';
import '../phrase-maker.css';
import { AddRowBar } from './add-row-bar';
import { EditBar } from './edit-bar';
import { GridTable } from './grid-table';
import { moreActions, playAction, saveAction, statusWords } from './phrase-actions';
import { usePhraseGrid } from './use-phrase-grid';

type Phrase = ReturnType<typeof usePhraseGrid>;
type WorkProps = { phrase: Phrase; words: (key: string) => string };

// The work in the middle: the add bar, the grid, and the edit bar for the picked row or note.
function PhraseWork({ phrase, words }: WorkProps): ReactNode {
  const { grid } = phrase;
  return (
    <div className="rbs-tool-recipe-body phrase-maker-body">
      <AddRowBar
        grid={grid}
        words={words}
        hasDrums={phrase.optional.hasDrums}
        hasTurtle={phrase.optional.hasTurtle}
        onChange={phrase.changeRows}
      />
      <GridTable
        grid={grid}
        selection={phrase.selection}
        playingColumn={phrase.preview.playingColumn}
        words={words}
        pitchWords={phrase.pitchWords}
        onToggle={phrase.toggle}
        onChange={(changed) => {
          phrase.change(changed, phrase.selection);
        }}
        hear={phrase.hear}
        onSelect={phrase.setSelection}
        onLyric={(column, lyric) => {
          phrase.change(setLyric(grid, column, lyric), phrase.selection);
        }}
      />
      <EditBar
        grid={grid}
        selection={phrase.selection}
        drums={phrase.optional.drums}
        music={phrase.music}
        words={words}
        pitchWords={phrase.pitchWords}
        onChange={phrase.change}
        onChangeRows={phrase.changeRows}
      />
    </div>
  );
}

/** The Phrase Maker: mark cells in a grid of pitches by notes, hear it, and save it as an action of notes. */
export function PhraseMakerView({ api, toolWindow }: ToolProps): ReactNode {
  const phrase = usePhraseGrid(api, toolWindow);
  const words = (key: string) => api.text.find(`tool.${key}`);
  return (
    <div className="phrase-maker rbs-tool-recipe">
      <ToolActions
        main={playAction(phrase, words)}
        others={[saveAction(phrase, words)]}
        more={{ label: words('more'), items: moreActions(phrase, words) }}
      />
      <PhraseWork phrase={phrase} words={words} />
      <ToolStatusLine words={statusWords(phrase, words)} />
    </div>
  );
}
