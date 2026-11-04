import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../../music/services';
import { clearMarks, setLyric } from '../grid';
import { sortRows } from '../sort-rows';
import '../phrase-maker.css';
import { AddRowBar } from './add-row-bar';
import { EditBar } from './edit-bar';
import { GridTable } from './grid-table';
import { usePhraseGrid } from './use-phrase-grid';

type Phrase = ReturnType<typeof usePhraseGrid>;

type ToolButton = { word: string; onClick: () => void; isPressed?: boolean; isMain?: boolean };

function toolButtons(phrase: Phrase, pitches: MusicPitchesService): ToolButton[] {
  const { grid, preview } = phrase;
  const playOrStop = () => {
    if (preview.isPlaying) preview.stop();
    else preview.play(grid);
  };
  return [
    {
      word: preview.isPlaying ? 'stop' : 'play',
      isPressed: preview.isPlaying,
      onClick: playOrStop,
    },
    { word: 'save', isMain: true, onClick: phrase.save },
    {
      word: 'sort',
      onClick: () => {
        phrase.changeRows(sortRows(grid, pitches), 'sortRows', undefined);
      },
    },
    {
      word: 'clear',
      onClick: () => {
        phrase.change(clearMarks(grid));
      },
    },
    {
      word: 'lyrics',
      isPressed: grid.hasLyrics,
      onClick: () => {
        phrase.change({ ...grid, hasLyrics: !grid.hasLyrics });
      },
    },
    { word: 'export', onClick: phrase.exportPage },
  ];
}

type ToolbarProps = {
  phrase: Phrase;
  words: (key: string) => string;
  pitches: MusicPitchesService;
};

// The buttons keep their places, so the list position is a steady key even as Play turns into Stop.
function Toolbar({ phrase, words, pitches }: ToolbarProps): ReactNode {
  return (
    <div className="rbs-tool-row">
      {toolButtons(phrase, pitches).map((button, index) => (
        <button
          key={index}
          type="button"
          className={button.isMain === true ? 'rbs-tool-main' : undefined}
          aria-pressed={button.isPressed}
          onClick={button.onClick}
        >
          {words(button.word)}
        </button>
      ))}
    </div>
  );
}

// Shown once the tool block is deleted: from then on, row changes stay in the tool.
function UnlinkedNote({ words }: { words: (key: string) => string }): ReactNode {
  return (
    <p className="phrase-maker-unlinked" role="status">
      {words('unlinked')}
    </p>
  );
}

/** The Phrase Maker: mark cells in a grid of pitches by notes, hear it, and save it as an action of notes. */
export function PhraseMakerView({ api, toolWindow }: ToolProps): ReactNode {
  const phrase = usePhraseGrid(api, toolWindow);
  const { grid, preview } = phrase;
  const words = (key: string) => api.text.find(`tool.${key}`);
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return (
    <div className="phrase-maker rbs-tool-stack">
      <Toolbar phrase={phrase} words={words} pitches={pitches} />
      {!phrase.isLinked && <UnlinkedNote words={words} />}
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
        playingColumn={preview.playingColumn}
        words={words}
        pitchWords={phrase.pitchWords}
        onToggle={phrase.toggle}
        onSelect={phrase.setSelection}
        onLyric={(column, lyric) => {
          phrase.change(setLyric(grid, column, lyric));
        }}
      />
      <EditBar
        grid={grid}
        selection={phrase.selection}
        drums={phrase.optional.drums}
        words={words}
        pitchWords={phrase.pitchWords}
        onChange={phrase.change}
        onChangeRows={phrase.changeRows}
      />
    </div>
  );
}
