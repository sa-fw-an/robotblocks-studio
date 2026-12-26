import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../../music/services';
import type { VoiceMoment } from '../../sound/services';
import { BeatLights } from './beat-lights';
import { LINE_HEIGHT, LINE_WIDTH, drawPitchLine } from './pitch-line';
import { LONGEST_SECONDS } from './recorder';

type ListeningProps = { api: PluginApi; bpm: number; latest: readonly VoiceMoment[] };

const SECONDS_PER_MINUTE = 60;

// Seconds as minutes and seconds, like 1:05.
function clockText(seconds: number): string {
  const rest = String(Math.floor(seconds % SECONDS_PER_MINUTE)).padStart(2, '0');
  return `${String(Math.floor(seconds / SECONDS_PER_MINUTE))}:${rest}`;
}

/** What shows while the tool listens: the beat to hum along to, the note heard now, and the line the voice draws. */
export function Listening({ api, bpm, latest }: ListeningProps): ReactNode {
  const { path, semitone } = drawPitchLine(latest);
  const key = api.services.get<MusicKeyService>('music.key');
  const heard =
    semitone === undefined ? '' : key.pitchWordsInProjectKey(Math.max(0, Math.round(semitone)));
  return (
    <div className="hum-listening">
      <div className="hum-listening-top">
        <BeatLights api={api} bpm={bpm} />
        <span className="hum-clock" dir="ltr">
          {`${clockText(latest.at(-1)?.at ?? 0)} / ${clockText(LONGEST_SECONDS)}`}
        </span>
      </div>
      <p className="hum-heard-now" aria-hidden="true">
        {heard}
      </p>
      <svg
        className="hum-line"
        viewBox={`0 0 ${String(LINE_WIDTH)} ${String(LINE_HEIGHT)}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d={path} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
