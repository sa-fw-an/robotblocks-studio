import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { LiveScore } from '../live-score';
import { layOutScore } from '../score-layout';
import { musicEndX } from '../timeline';
import type { Timeline } from '../timeline';
import { drawnScale } from '../zoom';
import './live-score.css';
import './live-score-toolbar.css';
import { EmptyScore } from './empty-score';
import { NoteActions } from './note-actions';
import type { PickedNote } from './note-actions';
import { usePartsView } from './parts-switch';
import type { PartsView } from './parts-switch';
import { ScoreArea } from './score-area';
import { ToolbarIcon } from './toolbar-icons';
import { IconWordsButton, TwoWaySwitch } from './two-way-switch';
import { useLiveScore } from './use-live-score';
import { usePlayhead } from './use-playhead';
import type { Playhead } from './use-playhead';
import { useZoom } from './use-zoom';
import type { Zoom } from './use-zoom';
import { useZoomGestures } from './use-zoom-gestures';
import { ZoomButtons } from './zoom-buttons';

type ToolbarProps = {
  api: PluginApi;
  playhead: Playhead;
  zoom: Zoom;
  view: PartsView;
  // The picked note's buttons, which show only while a note is picked in Edit.
  noteActions: ReactNode;
};

// Staff or Piano roll, View or Edit, Separate parts or Condensed; then Follow and the zoom.
function Toolbar({ api, playhead, zoom, view, noteActions }: ToolbarProps) {
  const words = (key: string) => api.text.find(key);
  return (
    <div role="toolbar" aria-label={words('title')} className="rbs-tool-row live-score-toolbar">
      <TwoWaySwitch
        label={words('view')}
        off={{ words: words('staff'), icon: <ToolbarIcon name="staff" /> }}
        on={{ words: words('pianoRoll'), icon: <ToolbarIcon name="pianoRoll" /> }}
        isOn={view.isPianoRoll}
        setIsOn={view.showPianoRoll}
      />
      <TwoWaySwitch
        label={words('mode.label')}
        off={{ words: words('mode.view'), icon: <Icon name="eye" /> }}
        on={{ words: words('mode.edit'), icon: <Icon name="pen" /> }}
        isOn={view.isEditing}
        setIsOn={view.setIsEditing}
      />
      <TwoWaySwitch
        label={words('condensed.parts')}
        off={{ words: words('condensed.separate'), icon: <ToolbarIcon name="separate" /> }}
        on={{ words: words('condensed.condensed'), icon: <ToolbarIcon name="condensed" /> }}
        isOn={view.isCondensed}
        setIsOn={view.showCondensed}
      />
      <IconWordsButton
        face={{ words: words('follow'), icon: <ToolbarIcon name="follow" /> }}
        isPressed={playhead.isFollowing}
        onPress={playhead.follow}
      />
      <ZoomButtons zoom={zoom} words={words} />
      {noteActions}
    </div>
  );
}

// The score changes in place, so its count of changes says when to plan it again.
function useLayout(api: PluginApi, liveScore: ReturnType<typeof useLiveScore>, view: PartsView) {
  const { score, changes } = liveScore;
  const { isPianoRoll, isCondensed } = view;
  return useMemo(
    () => layOutScore(api, score, { isPianoRoll, isCondensed }),
    [api, score, changes, isPianoRoll, isCondensed],
  );
}

// The score's zoom, and its playhead, which follows at that zoom; both scroll the same view.
function useZoomAndPlayhead(api: PluginApi, score: LiveScore, timeline: Timeline, view: PartsView) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const zoom = useZoom(scrollRef);
  const playhead = usePlayhead(api, scrollRef, {
    timeline,
    musicEndX: musicEndX(score, timeline),
    zoom: drawnScale(zoom.level),
    view: `${String(view.isPianoRoll)} ${String(view.isCondensed)}`,
  });
  useZoomGestures(scrollRef, zoom);
  return { zoom, playhead };
}

function isEmptyScore(score: LiveScore): boolean {
  return score.threads.every((thread) => thread.notes.length + thread.moves.length === 0);
}

// Play comes first, as in every tool that plays: the score fills in as the program runs.
function PlayAction({ api }: { api: PluginApi }): ReactNode {
  const play = () => void api.tools.play();
  return (
    <ToolActions main={{ name: 'play', label: api.text.find('play'), icon: 'play', act: play }} />
  );
}

/** The Live score: what the program plays and draws, as sheet music, while it runs. */
export function LiveScoreView({ api }: ToolProps): ReactNode {
  const liveScore = useLiveScore(api);
  const view = usePartsView();
  const layout = useLayout(api, liveScore, view);
  const { zoom, playhead } = useZoomAndPlayhead(api, liveScore.score, layout.timeline, view);
  // What the last edit did, or why it couldn't; a status line, so screen readers say it politely.
  const [status, setStatus] = useState('');
  const [picked, setPicked] = useState<PickedNote | null>(null);
  // Condensed is a view only, so its notes have no buttons.
  const canAct = view.isEditing && !view.isCondensed && picked !== null;
  return (
    <div className="live-score rbs-tool-recipe">
      <div className="live-score-bar">
        <PlayAction api={api} />
        <Toolbar
          api={api}
          playhead={playhead}
          zoom={zoom}
          view={view}
          noteActions={canAct && <NoteActions api={api} picked={picked} say={setStatus} />}
        />
      </div>
      <div className="rbs-tool-recipe-body live-score-body">
        {isEmptyScore(liveScore.score) && <EmptyScore words={api.text.find('empty')} />}
        <ScoreArea
          api={api}
          playhead={playhead}
          zoom={drawnScale(zoom.level)}
          layout={layout}
          isEditing={view.isEditing}
          isCondensed={view.isCondensed}
          liveScore={liveScore}
          say={setStatus}
          onPick={setPicked}
        />
      </div>
      <ToolStatusLine words={status} />
    </div>
  );
}
