// Safari's audio session is newer than TypeScript's list of browser parts.
type AudioSessionNavigator = Navigator & { audioSession: { type: string } };

function hasAudioSession(browser: Navigator): browser is AudioSessionNavigator {
  return 'audioSession' in browser;
}

// Every use of the microphone in the app, by whoever asked: the questions still open, and the streams not let go of yet.
let openQuestions = 0;
const openStreams = new Set<MediaStream>();

/** Tells Safari what the page does with sound: only play, or also listen while a microphone is asked for or open. */
export function setAudioSession(): void {
  if (!hasAudioSession(navigator)) return;
  const isListening = openQuestions > 0 || openStreams.size > 0;
  // "Playback" sound plays even with the iPhone silent switch on, but Safari then refuses the microphone.
  navigator.audioSession.type = isListening ? 'play-and-record' : 'playback';
}

/** Asks the browser for the microphone. Rejects when the user says no, or there is none. Give the stream to `letGo` after. */
export async function askForMicrophone(audio: true | MediaTrackConstraints): Promise<MediaStream> {
  openQuestions += 1;
  setAudioSession();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio });
    openStreams.add(stream);
    return stream;
  } finally {
    openQuestions -= 1;
    setAudioSession();
  }
}

/** Starts an audio context that hears the stream. Throws when the browser refuses the microphone's sample rate. */
export function hearStream(stream: MediaStream) {
  const context = new AudioContext();
  try {
    return { context, source: context.createMediaStreamSource(stream) };
  } catch (error) {
    void context.close();
    throw error;
  }
}

/** Lets go of a microphone stream: the browser's recording light goes out. */
export function letGo(stream: MediaStream | undefined): void {
  if (stream === undefined) return;
  for (const track of stream.getTracks()) track.stop();
  openStreams.delete(stream);
  setAudioSession();
}
