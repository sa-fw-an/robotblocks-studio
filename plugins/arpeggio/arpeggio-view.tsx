import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import { saveArpeggio } from './arpeggio-blocks';
import { ArpeggioGrid } from './arpeggio-grid';
import { ArpeggioToolbar } from './arpeggio-toolbar';
import { listSounds, shiftMarks } from './marks';
import { useArpeggio } from './use-arpeggio';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
// Shift with the up or down arrow moves every mark a row, as v3's keys do.
const SHIFT_KEYS: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };

/** The Arpeggio tool: mark a semitone for each step, hear the notes inside played through them, save as an action (v3 arpeggio.js). */
export function ArpeggioView(props: ToolProps): ReactNode {
  const { api, toolWindow } = props;
  const { notes, marks, change, toggle, player } = useArpeggio(props);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rows = SHIFT_KEYS[event.key];
    if (!event.shiftKey || rows === undefined) return;
    event.preventDefault();
    change(shiftMarks(marks, rows));
  };
  const sounding = player.soundingIndex;
  return (
    <div style={TOOL_STYLE} onKeyDown={onKeyDown}>
      <ArpeggioToolbar
        api={api}
        isPlaying={player.isPlaying}
        hasMarks={marks.some((mark) => mark !== undefined)}
        togglePlay={() => {
          if (player.isPlaying) player.stop();
          else player.play(listSounds(notes, marks));
        }}
        save={() => {
          saveArpeggio(api, notes, marks);
          toolWindow.setUnsavedWork(false);
        }}
        clear={() => {
          change(marks.map(() => undefined));
        }}
        shift={(rows) => {
          change(shiftMarks(marks, rows));
        }}
      />
      <ArpeggioGrid
        api={api}
        marks={marks}
        soundingStep={sounding === undefined ? undefined : sounding % marks.length}
        toggle={toggle}
      />
    </div>
  );
}
