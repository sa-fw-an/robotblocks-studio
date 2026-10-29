import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { ToolMeter } from './meter-model';

// The tool plays the beats at the project's tempo, in quarter notes a minute, as v3 plays at the master tempo.
const MILLISECONDS_PER_MINUTE = 60_000;
const QUARTER_NOTE = 4;
// v3 plays a snare on strong beats and a kick on weak ones; a high and a low synth note work without drums.
const STRONG_HZ = 880;
const WEAK_HZ = 440;
const CLICK_SECONDS = 0.08;
const CLICK_VOLUME = 50;
const CLICK_INSTRUMENT = 'sound.electronic-synth';
const CLICK_CHANNEL = 'meter-tool';

/** How long one beat lasts, in page milliseconds, at this tempo. */
export function beatMilliseconds(beatNote: number, bpm: number): number {
  return (MILLISECONDS_PER_MINUTE / bpm) * (QUARTER_NOTE / beatNote);
}

function playBeat(api: PluginApi, isStrong: boolean): void {
  api.services.get<SoundService>('sound').playNow({
    channel: CLICK_CHANNEL,
    instrument: CLICK_INSTRUMENT,
    hz: isStrong ? STRONG_HZ : WEAK_HZ,
    length: CLICK_SECONDS,
    volume: CLICK_VOLUME,
  });
}

/** While playing, goes round the bar on a page timer (a preview, not program time), giving the beat sounding now. */
export function useMeterPlayer(api: PluginApi, meter: ToolMeter, isPlaying: boolean) {
  const [playingBeat, setPlayingBeat] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!isPlaying) return;
    let beat = 0;
    const playNextBeat = () => {
      beat = (beat % meter.beats) + 1;
      setPlayingBeat(beat);
      playBeat(api, meter.strongBeats.includes(beat));
    };
    playNextBeat();
    const bpm = api.services.get<MusicTempoService>('music.tempo').projectTempo();
    const timer = setInterval(playNextBeat, beatMilliseconds(meter.beatNote, bpm));
    return () => {
      clearInterval(timer);
      setPlayingBeat(undefined);
    };
  }, [api, meter, isPlaying]);
  return playingBeat;
}
