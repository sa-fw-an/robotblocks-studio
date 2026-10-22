import { useEffect, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { ToolMeter } from './meter-model';

// Music's default tempo, in quarter notes a minute: the tool plays the beats at it.
const QUARTER_NOTES_PER_MINUTE = 90;
const MILLISECONDS_PER_MINUTE = 60_000;
const QUARTER_NOTE = 4;
// v3 plays a snare on strong beats and a kick on weak ones; a high and a low synth note work without drums.
const STRONG_HZ = 880;
const WEAK_HZ = 440;
const CLICK_SECONDS = 0.08;
const CLICK_VOLUME = 50;
const CLICK_INSTRUMENT = 'sound.electronic-synth';
const CLICK_CHANNEL = 'meter-tool';

/** How long one beat lasts, in page milliseconds, at music's default tempo. */
export function beatMilliseconds(beatNote: number): number {
  return (MILLISECONDS_PER_MINUTE / QUARTER_NOTES_PER_MINUTE) * (QUARTER_NOTE / beatNote);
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
    const timer = setInterval(playNextBeat, beatMilliseconds(meter.beatNote));
    return () => {
      clearInterval(timer);
      setPlayingBeat(undefined);
    };
  }, [api, meter, isPlaying]);
  return playingBeat;
}
