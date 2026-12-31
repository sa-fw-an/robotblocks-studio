import type { KeyboardEvent, ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import { saveArpeggio } from './arpeggio-blocks';
import { ArpeggioGrid } from './arpeggio-grid';
import './arpeggio.css';
import { listSounds, shiftMarks } from './marks';
import { startSounds } from './play-sounds';
import { useArpeggio } from './use-arpeggio';

// Shift with the up or down arrow moves every mark a row.
const SHIFT_KEYS: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };

type Arpeggio = ReturnType<typeof useArpeggio>;

function playAction(api: PluginApi, arpeggio: Arpeggio): ToolAction {
  const { player, notes, marks } = arpeggio;
  return {
    name: 'play',
    label: api.text.find(player.isPlaying ? 'stop' : 'play'),
    icon: player.isPlaying ? 'stop' : 'play',
    act: () => {
      if (player.isPlaying) player.stop();
      else player.play((showStep) => startSounds(api, listSounds(notes, marks), showStep));
    },
  };
}

function moveAction(api: PluginApi, arpeggio: Arpeggio, rows: number): ToolAction {
  return {
    name: rows > 0 ? 'moveUp' : 'moveDown',
    label: api.text.find(rows > 0 ? 'moveUp' : 'moveDown'),
    act: () => {
      arpeggio.change(shiftMarks(arpeggio.marks, rows));
    },
  };
}

function saveAction({ api, toolWindow }: ToolProps, arpeggio: Arpeggio): ToolAction {
  return {
    name: 'save',
    label: api.text.find('save'),
    icon: 'blocks',
    act: () => {
      saveArpeggio(api, arpeggio.notes, arpeggio.marks, toolWindow.openedFrom);
      arpeggio.setIsMade(true);
    },
  };
}

function clearAction(api: PluginApi, arpeggio: Arpeggio): ToolAction {
  return {
    name: 'clear',
    label: api.text.find('clear'),
    icon: 'trash',
    isDisabled: arpeggio.marks.every((mark) => mark === undefined),
    act: () => {
      arpeggio.change(arpeggio.marks.map(() => undefined));
    },
  };
}

// The words at the foot: the step sounding now, that the action is made, or how many steps are marked.
function statusWords(
  api: PluginApi,
  { marks, isMade }: Arpeggio,
  sounding: number | undefined,
): string {
  const steps = String(marks.length);
  if (sounding !== undefined) {
    return api.text
      .find('playingStatus')
      .replace('{step}', String(sounding + 1))
      .replace('{steps}', steps);
  }
  if (isMade) return api.text.find('made');
  const marked = marks.filter((mark) => mark !== undefined).length;
  return api.text.find('status').replace('{marked}', String(marked)).replace('{steps}', steps);
}

/** The Arpeggio tool: mark a semitone for each step, hear the notes inside played through them, save as an action. */
export function ArpeggioView(props: ToolProps): ReactNode {
  const { api } = props;
  const arpeggio = useArpeggio(props);
  const { marks, change, toggle, player } = arpeggio;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rows = SHIFT_KEYS[event.key];
    if (!event.shiftKey || rows === undefined) return;
    event.preventDefault();
    change(shiftMarks(marks, rows));
  };
  const sounding = player.step === undefined ? undefined : player.step % marks.length;
  return (
    <div className="rbs-tool-recipe" onKeyDown={onKeyDown}>
      <ToolActions
        main={playAction(api, arpeggio)}
        others={[
          moveAction(api, arpeggio, 1),
          moveAction(api, arpeggio, -1),
          saveAction(props, arpeggio),
        ]}
        more={{ label: api.text.find('more'), items: [clearAction(api, arpeggio)] }}
      />
      <div className="rbs-tool-recipe-body arpeggio-body">
        <ArpeggioGrid api={api} marks={marks} soundingStep={sounding} toggle={toggle} />
      </div>
      <ToolStatusLine words={statusWords(api, arpeggio, sounding)} />
    </div>
  );
}
