import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolAction, ToolMoreMenuProps, ToolProps } from '@rbs/plugin-api';
import { moveTune } from '../tune/tune-edits';
import './hum.css';
import { Listening } from './listening';
import { NoteEditor } from './note-editor';
import { reportWords } from './status-words';
import { TempoBox } from './tempo-box';
import { TuneRoll } from './tune-roll';
import { useHum } from './use-hum';
import type { Hum } from './use-hum';

type PartProps = { api: PluginApi; hum: Hum };

const KEYS_PER_OCTAVE = 12;

function recordAction({ api, hum }: PartProps): ToolAction {
  const { recording } = hum;
  if (recording.state !== 'off') {
    return { name: 'stop', label: api.text.find('stop'), icon: 'stop', act: recording.stop };
  }
  return { name: 'record', label: api.text.find('record'), icon: 'record', act: hum.record };
}

function playAction({ api, hum }: PartProps): ToolAction {
  const { playback, tune } = hum;
  if (playback.isPlaying) {
    return { name: 'play', label: api.text.find('stop'), icon: 'stop', act: playback.stop };
  }
  const play = () => {
    playback.play(tune);
  };
  return { name: 'play', label: api.text.find('play'), icon: 'play', act: play };
}

// With no tune yet, or while it listens, there is only one thing to press.
function barActions(parts: PartProps): { main: ToolAction; others: ToolAction[] } {
  const { api, hum } = parts;
  const record = recordAction(parts);
  if (hum.tune.notes.length === 0 || hum.recording.state !== 'off') {
    return { main: record, others: [] };
  }
  const label = api.text.find(hum.tune.isUpdate ? 'updateBlocks' : 'makeBlocks');
  const make: ToolAction = { name: 'make', label, icon: 'blocks', act: hum.makeBlocks };
  return { main: playAction(parts), others: [record, make] };
}

function moreMenu({ api, hum }: PartProps): ToolMoreMenuProps {
  const { recording, tune } = hum;
  const isDisabled = tune.notes.length === 0 || recording.state !== 'off';
  const item = (name: string, act: () => void): ToolAction => {
    return { name, label: api.text.find(name), isDisabled, act };
  };
  return {
    label: api.text.find('more'),
    items: [
      item('fitKey', hum.fitToKey),
      item('octaveUp', () => {
        hum.edit(moveTune(tune.notes, KEYS_PER_OCTAVE));
      }),
      item('octaveDown', () => {
        hum.edit(moveTune(tune.notes, -KEYS_PER_OCTAVE));
      }),
      item('clear', () => {
        hum.edit([]);
      }),
    ],
  };
}

function HumWork({ api, hum }: PartProps): ReactNode {
  const { tune, recording, selected, edit, move } = hum;
  if (recording.state === 'on') {
    return <Listening api={api} bpm={tune.bpm} latest={recording.latest} />;
  }
  if (tune.notes.length === 0) {
    return (
      <div className="rbs-tool-empty">
        <Icon name="hum" />
        <p>{api.text.find('howTo')}</p>
      </div>
    );
  }
  return (
    <>
      <TuneRoll
        {...{ api, selected, move }}
        notes={tune.notes}
        playing={hum.playback.playing}
        select={hum.select}
        remove={hum.remove}
      />
      <NoteEditor {...{ api, selected, edit, move }} notes={tune.notes} />
    </>
  );
}

function statusWords(api: PluginApi, hum: Hum): string {
  const { recording, playback, report, tune } = hum;
  if (recording.state === 'asking') return api.text.find('status.asking');
  if (recording.state === 'on') return api.text.find('status.listening');
  if (playback.isPlaying) return api.text.find('status.playing');
  const count = tune.notes.filter(({ semitone }) => semitone !== undefined).length;
  return reportWords(api, report, count);
}

/** Hum to blocks: hum, sing or whistle a tune, fix the notes the tool heard, and make them note blocks. */
export function HumView(props: ToolProps): ReactNode {
  const { api } = props;
  const hum = useHum(props);
  const parts = { api, hum };
  const isProblem = hum.report !== undefined && 'problem' in hum.report;
  return (
    <div className="rbs-tool-recipe hum">
      <ToolActions {...barActions(parts)} more={moreMenu(parts)} />
      <div className="rbs-tool-recipe-body hum-body">
        <TempoBox
          label={api.text.find('tempo')}
          bpm={hum.tune.bpm}
          isDisabled={hum.recording.state !== 'off'}
          setBpm={hum.setBpm}
        />
        <HumWork {...parts} />
        <p className="hum-privacy">{api.text.find('privacy')}</p>
      </div>
      <ToolStatusLine words={statusWords(api, hum)} isProblem={isProblem} />
    </div>
  );
}
