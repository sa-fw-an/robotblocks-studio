import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { pianoFor } from '../piano';
import { computerKeyHandlers } from './computer-keys';
import { LanePicture } from './lane-picture';
import { PianoKeys } from './piano-keys';
import './play-along.css';
import { SettingsRow } from './settings-row';
import { statusOf } from './status-words';
import { SummaryCard } from './summary-card';
import { actionsOf } from './tool-actions';
import { usePlayAlong } from './use-play-along';
import type { PlayAlong } from './use-play-along';

type PartProps = { api: PluginApi; tool: PlayAlong };

// The CSS sets how narrow the piano may get from the number of its white keys.
function pianoStyle(whiteCount: number): CSSProperties & Record<'--play-along-whites', string> {
  return { '--play-along-whites': String(whiteCount) };
}

/** The notes coming down, and the piano under them. Both scroll sideways as one. */
function Stage({ api, tool }: PartProps): ReactNode {
  const { player, nameOf, part } = tool;
  const scroller = useRef<HTMLDivElement>(null);
  // Bars to practise keep the whole part's piano, so no key moves.
  const piano = useMemo(() => pianoFor(part?.notes ?? []), [part]);
  return (
    <div ref={scroller} className="play-along-stage" dir="ltr">
      <div className="play-along-piano" style={pianoStyle(piano.whiteCount)}>
        <LanePicture {...{ player, piano, nameOf, scroller }} />
        <PianoKeys {...{ player, piano, nameOf }} label={api.text.find('piano')} />
      </div>
    </div>
  );
}

function Work({ api, tool }: PartProps): ReactNode {
  const { player, song, whole } = tool;
  if (song === undefined) return null;
  if (whole === undefined) {
    return (
      <div className="rbs-tool-empty">
        <Icon name="fallingBars" />
        <p>{api.text.find('empty')}</p>
      </div>
    );
  }
  // The summary takes the picture's place, so the end of a song is one calm thing to read.
  if (player.summary !== undefined) {
    const playWhole = () => {
      tool.startSong(whole);
    };
    const { summary, practice } = player;
    const isCut = practice.song !== whole;
    return <SummaryCard {...{ api, summary, isCut, playWhole }} practiseBars={tool.practiseBars} />;
  }
  return (
    <>
      <Stage api={api} tool={tool} />
      <p className="play-along-note">{api.text.find('keysHint')}</p>
    </>
  );
}

/** The Play along tool: the project's song comes down to a piano, and the person plays one part of it. It never changes the project. */
export function PlayAlongView({ api, toolWindow }: ToolProps): ReactNode {
  const tool = usePlayAlong({ api, toolWindow });
  const { player, song, part, midi } = tool;
  const status = statusOf(api, { ...tool, midi: midi.state });
  return (
    <div
      ref={tool.root}
      className="rbs-tool-recipe play-along"
      data-tool-keys
      tabIndex={-1}
      {...computerKeyHandlers(player)}
    >
      <ToolActions {...actionsOf(api, tool)} />
      <div className="rbs-tool-recipe-body play-along-body">
        <SettingsRow
          {...{ api, player, midi, parts: song?.parts ?? [], stack: part?.stack ?? '' }}
          choosePart={tool.choosePart}
          save={(settings) => {
            toolWindow.save(settings);
          }}
        />
        <Work api={api} tool={tool} />
      </div>
      <ToolStatusLine {...status} />
    </div>
  );
}
