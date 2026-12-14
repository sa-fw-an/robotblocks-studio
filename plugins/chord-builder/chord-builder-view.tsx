import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { BeatGrid } from './beat-grid';
import { ChordButtons, KeyPicker } from './chord-picker';
import { useChordBuilder } from './use-chord-builder';
import { useProgressionPlayer } from './use-progression-player';
import { makeChordBlocks } from './write-blocks';

type ToolButtonsProps = {
  api: PluginApi;
  hasChords: boolean;
  player: { isPlaying: boolean; stop: () => void };
  play: () => void;
  clear: () => void;
  makeBlocks: () => void;
};

// Play (Stop while playing), Clear and Make blocks. With no chords placed there is nothing to do.
function ToolButtons(props: ToolButtonsProps): ReactNode {
  const { api, hasChords, player } = props;
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <button
        type="button"
        aria-pressed={player.isPlaying}
        disabled={!hasChords && !player.isPlaying}
        onClick={player.isPlaying ? player.stop : props.play}
      >
        {api.text.find(player.isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" disabled={!hasChords} onClick={props.clear}>
        {api.text.find('clear')}
      </button>
      <button type="button" disabled={!hasChords} onClick={props.makeBlocks}>
        {api.text.find('makeBlocks')}
      </button>
    </div>
  );
}

/** The Chord builder tool: pick a key, place chords by Roman numeral on the beats, hear them, and write them as blocks. */
export function ChordBuilderView({ api, toolWindow }: ToolProps): ReactNode {
  const builder = useChordBuilder(api, toolWindow);
  const player = useProgressionPlayer(api);
  const { progression } = builder;
  const hasChords = progression.beats.some((chord) => chord !== undefined);
  return (
    <div className="rbs-tool-stack">
      <ToolButtons
        api={api}
        hasChords={hasChords}
        player={player}
        play={() => {
          player.play(progression);
        }}
        clear={builder.clear}
        makeBlocks={() => {
          makeChordBlocks(api, progression);
          toolWindow.setUnsavedWork(false);
        }}
      />
      <KeyPicker api={api} chosen={progression.key} changeKey={builder.changeKey} />
      <ChordButtons
        api={api}
        mode={progression.key.mode}
        picked={builder.picked}
        pick={builder.pick}
      />
      <BeatGrid
        api={api}
        beats={progression.beats}
        soundingBeat={player.soundingBeat}
        placeOnBeat={builder.placeOnBeat}
      />
    </div>
  );
}
