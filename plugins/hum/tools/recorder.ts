import type {
  SoundSingingService,
  VoiceListener,
  VoiceMoment,
  VoiceProblem,
} from '../../sound/services';

/** The longest recording, in seconds: three minutes. */
export const LONGEST_SECONDS = 180;
// The live line shows the last 4 seconds: 200 moments of 0.02 seconds.
const SHOWN_MOMENTS = 200;

/** What ended a recording: the Stop button, or something that would spoil it. */
export type RecordingEnd = 'stop' | 'play' | 'longest' | 'left' | 'unplugged';

/** What the tool shows of a recording: whether the browser still asks for the microphone, and the last few seconds heard. */
export type RecordingView = { state: 'off' | 'asking' | 'on'; latest: readonly VoiceMoment[] };

/** Hears how a recording goes: each new view, and at its end what was heard, or why the microphone could not start. */
export type RecordingListener = {
  show(view: RecordingView): void;
  finished(moments: readonly VoiceMoment[], end: RecordingEnd): void;
  failed(problem: VoiceProblem): void;
};

/** One recording: what it heard so far, and how to let go of the microphone once it is open. */
type Take = { moments: VoiceMoment[]; letGo: () => void };

/** With no recording going. */
export const NOT_RECORDING: RecordingView = { state: 'off', latest: [] };

// The voice's moments go to the take. The recording ends by itself when it is too long, or the microphone goes away.
function hearInto(
  take: Take,
  listener: RecordingListener,
  end: (reason: RecordingEnd) => void,
): VoiceListener {
  return {
    hear: (moments) => {
      take.moments.push(...moments);
      listener.show({ state: 'on', latest: take.moments.slice(-SHOWN_MOMENTS) });
      if ((take.moments.at(-1)?.at ?? 0) >= LONGEST_SECONDS) end('longest');
    },
    ended: () => {
      end('unplugged');
    },
  };
}

/** Records one voice at a time. `end` keeps what was heard, `throwAway` does not; both let go of the microphone at once. */
export function makeRecorder(singing: SoundSingingService, listener: RecordingListener) {
  let current: Take | undefined;
  const throwAway = () => {
    if (current === undefined) return;
    current.letGo();
    current = undefined;
    listener.show(NOT_RECORDING);
  };
  const end = (reason: RecordingEnd) => {
    const moments = current?.moments ?? [];
    throwAway();
    // Stop while the browser still asks for the microphone leaves nothing to look at.
    if (moments.length > 0) listener.finished(moments, reason);
  };
  const open = async (take: Take) => {
    const voice = await singing.follow(hearInto(take, listener, end));
    const isWanted = current === take;
    if ('stop' in voice) {
      take.letGo = voice.stop;
      if (isWanted) listener.show({ state: 'on', latest: [] });
      // Stop was pressed, or the tool closed, while the browser still asked.
      else voice.stop();
    } else if (isWanted) {
      throwAway();
      listener.failed(voice.problem);
    }
  };
  return {
    start: () => {
      throwAway();
      current = { moments: [], letGo: () => undefined };
      listener.show({ state: 'asking', latest: [] });
      void open(current);
    },
    end,
    throwAway,
  };
}
