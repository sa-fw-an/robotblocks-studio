import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import { BeatGrid } from './beat-grid';
import './chord-builder.css';
import { BeatsPicker, ChordButtons, FamousPicker, KeyPicker } from './chord-picker';
import { countChords } from './progression';
import type { Progression } from './progression';
import { useChordBuilder } from './use-chord-builder';
import type { Made } from './use-chord-builder';
import { useProgressionPlayer } from './use-progression-player';

type Builder = ReturnType<typeof useChordBuilder>;
type Player = ReturnType<typeof useProgressionPlayer>;

function hasChords(progression: Progression): boolean {
  return countChords(progression.beats) > 0;
}

// Play turns into Stop while it plays. With no chords placed there is nothing to play.
function playAction(api: PluginApi, builder: Builder, player: Player): ToolAction {
  return {
    name: 'play',
    label: api.text.find(player.isPlaying ? 'stop' : 'play'),
    icon: player.isPlaying ? 'stop' : 'play',
    isDisabled: !hasChords(builder.progression) && !player.isPlaying,
    act: () => {
      if (player.isPlaying) player.stop();
      else player.play(builder.progression);
    },
  };
}

// Make blocks, or Update blocks while the ones the tool made are still there.
function makeBlocksAction(api: PluginApi, builder: Builder): ToolAction {
  return {
    name: 'makeBlocks',
    label: api.text.find(builder.isUpdate ? 'updateBlocks' : 'makeBlocks'),
    icon: 'blocks',
    isDisabled: !hasChords(builder.progression),
    act: builder.makeBlocks,
  };
}

function clearAction(api: PluginApi, builder: Builder): ToolAction {
  return {
    name: 'clear',
    label: api.text.find('clear'),
    icon: 'trash',
    isDisabled: !hasChords(builder.progression) && countChords(builder.progression.cutOff) === 0,
    act: builder.clear,
  };
}

// The words at the foot: the beat sounding while it plays, that the blocks are made or updated, how many chords no longer fit, else the key and how many beats hold a chord.
function statusWords(
  api: PluginApi,
  progression: Progression,
  sounding: number | undefined,
  made: Made | undefined,
): string {
  const { key, beatsPerBar, beats, cutOff } = progression;
  if (sounding !== undefined) {
    return api.text
      .find('playingStatus')
      .replace('{bar}', String(Math.floor(sounding / beatsPerBar) + 1))
      .replace('{beat}', String((sounding % beatsPerBar) + 1));
  }
  if (made !== undefined) return api.text.find(made);
  const cutOffCount = countChords(cutOff);
  if (cutOffCount > 0) return api.text.find('cutOff').replace('{count}', String(cutOffCount));
  return api.text
    .find('status')
    .replace('{key}', api.text.find(`keys.${key.mode}.${key.tonic}`))
    .replace('{placed}', String(countChords(beats)))
    .replace('{beats}', String(beats.length));
}

// The key, the famous progressions and the beats in a bar, side by side while they fit.
function Settings({ api, builder }: { api: PluginApi; builder: Builder }): ReactNode {
  const { key, beatsPerBar } = builder.progression;
  return (
    <div className="rbs-tool-form">
      <KeyPicker api={api} chosen={key} changeKey={builder.changeKey} />
      <FamousPicker api={api} fill={builder.fill} />
      <BeatsPicker api={api} chosen={beatsPerBar} change={builder.changeBeatsPerBar} />
    </div>
  );
}

/** The Chord builder tool: pick a key, place chords by Roman numeral on the beats, hear them, and write them as blocks. */
export function ChordBuilderView(props: ToolProps): ReactNode {
  const { api, toolWindow } = props;
  const builder = useChordBuilder(api, toolWindow);
  const player = useProgressionPlayer(api);
  const { progression } = builder;
  return (
    <div className="rbs-tool-recipe">
      <ToolActions
        main={playAction(api, builder, player)}
        others={[makeBlocksAction(api, builder)]}
        more={{ label: api.text.find('more'), items: [clearAction(api, builder)] }}
      />
      <div className="rbs-tool-recipe-body chord-builder-body">
        <Settings api={api} builder={builder} />
        <ChordButtons
          api={api}
          mode={progression.key.mode}
          picked={builder.picked}
          pick={builder.pick}
        />
        <BeatGrid
          api={api}
          beats={progression.beats}
          beatsPerBar={progression.beatsPerBar}
          soundingBeat={player.soundingBeat}
          placeOnBeat={builder.placeOnBeat}
        />
      </div>
      <ToolStatusLine words={statusWords(api, progression, player.soundingBeat, builder.made)} />
    </div>
  );
}
