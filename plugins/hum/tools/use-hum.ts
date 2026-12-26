import { useState } from 'react';
import { useUnsavedWork } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService } from '../../music/services';
import type { VoiceMoment } from '../../sound/services';
import { hearNotes } from '../listen/hear-notes';
import { isSilent } from '../listen/voice-frames';
import { findTempo, tempoToWrite } from '../tune/find-tempo';
import { fitToScale } from '../tune/fit-key';
import { snapLengths } from '../tune/snap-lengths';
import type { TuneNote } from '../tune/snap-lengths';
import { deleteNote, moveNote } from '../tune/tune-edits';
import type { RecordingEnd } from './recorder';
import type { Report } from './status-words';
import { usePlayback } from './use-playback';
import type { Playback } from './use-playback';
import { useRecording } from './use-recording';
import { useTune } from './use-tune';
import type { TuneTool } from './use-tune';

const SCALE_NOTES = 7;

type ActionParts = {
  tune: TuneTool;
  playback: Playback;
  selected: number;
  setReport: (report: Report | undefined) => void;
};

// The keys of the project's scale, in semitones above C0, its first note first.
function projectScale(api: PluginApi): number[] {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const scale = api.services.get<MusicKeyService>('music.key').scaleNotes(SCALE_NOTES);
  return scale.flatMap((note) => pitches.semitonesOf(note) ?? []);
}

/** Makes a tune of what the microphone heard, at the project's tempo when it was hummed along to it. Tells what came of it. */
function takeHeard(tune: TuneTool, moments: readonly VoiceMoment[], end: RecordingEnd): Report {
  const heard = hearNotes(moments);
  // With nothing heard, the tune from before stays.
  if (heard.length === 0) return { problem: isSilent(moments) ? 'silent' : 'noNotes' };
  const hummedAt = findTempo(heard, tune.bpm);
  const bpm = tempoToWrite(hummedAt, tune.bpm);
  tune.change({ notes: snapLengths(heard, hummedAt), bpm });
  return { heard: heard.length, end, tempo: bpm === tune.bpm ? undefined : bpm };
}

// What changes the tune by hand. Each change is one edit step and stops the tune that plays.
function tuneActions(api: PluginApi, { tune, playback, selected, setReport }: ActionParts) {
  const edit = (notes: TuneNote[]) => {
    playback.stop();
    setReport(undefined);
    tune.change({ notes, bpm: tune.bpm });
  };
  return {
    edit,
    setBpm: (bpm: number) => {
      playback.stop();
      tune.change({ notes: tune.notes, bpm });
    },
    move: (semitones: number) => {
      const moved = moveNote(tune.notes, selected, semitones);
      const semitone = moved[selected]?.semitone;
      if (semitone === undefined || semitone === tune.notes[selected]?.semitone) return;
      edit(moved);
      playback.tryKey(semitone);
    },
    remove: () => {
      edit(deleteNote(tune.notes, selected));
    },
    fitToKey: () => {
      const fitted = fitToScale(tune.notes, projectScale(api));
      const isMoved = JSON.stringify(fitted) !== JSON.stringify(tune.notes);
      if (isMoved) edit(fitted);
      setReport({ done: isMoved ? 'fitted' : 'fits' });
    },
  };
}

/** Everything the tool holds: the recording, the tune heard, the note picked, playing it back, and what happened last. */
export function useHum(props: ToolProps) {
  const { api } = props;
  const tune = useTune(props);
  const playback = usePlayback(api);
  const [picked, setPicked] = useState(0);
  const [report, setReport] = useState<Report>();
  // Deleting the last note picks the one before it.
  const selected = Math.min(picked, tune.notes.length - 1);
  const recording = useRecording(api, {
    finished: (moments, end) => {
      setPicked(0);
      setReport(takeHeard(tune, moments, end));
    },
    failed: (problem) => {
      setReport({ problem });
    },
  });
  useUnsavedWork(props.toolWindow, recording.state !== 'off');
  return {
    ...{ tune, playback, recording, report, selected, select: setPicked },
    ...tuneActions(api, { tune, playback, selected, setReport }),
    record: () => {
      // The microphone would hear the tune, or the program, playing.
      playback.stop();
      api.tools.stop();
      setReport(undefined);
      recording.start();
    },
    makeBlocks: () => {
      setReport({ done: tune.isUpdate ? 'updated' : 'made' });
      tune.makeBlocks();
    },
  };
}

/** Everything the tool holds, and what its buttons do. */
export type Hum = ReturnType<typeof useHum>;
