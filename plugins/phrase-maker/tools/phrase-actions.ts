import type { ToolAction } from '@rbs/plugin-api';
import { clearMarks } from '../grid';
import type { Grid } from '../grid';
import { sortRows } from '../sort-rows';
import { fillWords } from './fill-words';
import type { usePhraseGrid } from './use-phrase-grid';

type Phrase = ReturnType<typeof usePhraseGrid>;
type Words = (key: string) => string;

/** Play, which turns into Stop while the grid plays: the tool's main action. */
export function playAction(phrase: Phrase, words: Words): ToolAction {
  const { grid, preview } = phrase;
  return {
    name: 'play',
    label: words(preview.isPlaying ? 'stop' : 'play'),
    icon: preview.isPlaying ? 'stop' : 'play',
    act: () => {
      if (preview.isPlaying) preview.stop();
      else preview.play(grid);
    },
  };
}

/** Save as action: writes the grid as an action of notes, in one edit step. */
export function saveAction(phrase: Phrase, words: Words): ToolAction {
  return { name: 'save', label: words('save'), icon: 'blocks', act: phrase.save };
}

/** The less used actions, for the ⋯ menu: sort the rows, clear the marks, show the lyrics, export. */
export function moreActions(phrase: Phrase, words: Words): ToolAction[] {
  const { grid } = phrase;
  return [
    {
      name: 'sort',
      label: words('sort'),
      act: () => {
        phrase.changeRows(sortRows(grid, phrase.music.pitches), 'sortRows', undefined);
      },
    },
    {
      name: 'clear',
      label: words('clear'),
      icon: 'trash',
      isDisabled: countMarked(grid) === 0 && !hasLyricWords(grid),
      act: () => {
        phrase.change(clearMarks(grid), phrase.selection);
      },
    },
    {
      name: 'lyrics',
      label: words(grid.hasLyrics ? 'hideLyrics' : 'showLyrics'),
      act: () => {
        phrase.change({ ...grid, hasLyrics: !grid.hasLyrics }, phrase.selection);
      },
    },
    { name: 'export', label: words('export'), icon: 'export', act: phrase.exportPage },
  ];
}

function countMarked(grid: Grid): number {
  return grid.columns.reduce((count, column) => count + column.marked.length, 0);
}

function hasLyricWords(grid: Grid): boolean {
  return grid.columns.some((column) => Boolean(column.lyric));
}

/** The status line's words: the note playing now, the action just made, the deleted tool block, how to start on an empty grid, or the size of the grid. */
export function statusWords(phrase: Phrase, words: Words): string {
  const { grid, preview } = phrase;
  const notes = grid.columns.length;
  if (preview.playingColumn !== undefined) {
    return fillWords(words('playingStatus'), { number: preview.playingColumn + 1, notes });
  }
  if (phrase.isMade) return words('made');
  if (!phrase.isLinked) return words('unlinked');
  const marked = countMarked(grid);
  if (marked === 0) return words('hint');
  return fillWords(words('status'), { rows: grid.rows.length, notes, marked });
}
