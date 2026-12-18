import type { FilmSound } from './film-sounds';

// Sounds start just after "now", so the first one is never cut short.
const START_GAP_SECONDS = 0.05;
const NOTE = { loudness: 0.14, seconds: 0.9 };
const DRUM = { loudness: 0.5, seconds: 0.35, lowHz: 45, dropSeconds: 0.25 };
const ATTACK_SECONDS = 0.015;
const QUIET = 0.0001;
const FADE_SECONDS = 0.1;

// A soft triangle note, or a short sine thump that drops in pitch like a drum, at a time on the audio clock.
function playTone(audio: AudioContext, volume: GainNode, at: number, sound: FilmSound): void {
  const tone = audio.createOscillator();
  const loudness = audio.createGain();
  const shape = sound.isDrum ? DRUM : NOTE;
  tone.type = sound.isDrum ? 'sine' : 'triangle';
  tone.frequency.setValueAtTime(sound.hz, at);
  if (sound.isDrum) tone.frequency.exponentialRampToValueAtTime(DRUM.lowHz, at + DRUM.dropSeconds);
  loudness.gain.setValueAtTime(QUIET, at);
  loudness.gain.exponentialRampToValueAtTime(shape.loudness, at + ATTACK_SECONDS);
  loudness.gain.exponentialRampToValueAtTime(QUIET, at + shape.seconds);
  tone.connect(loudness).connect(volume);
  tone.start(at);
  tone.stop(at + 1);
}

/** Plays the film's sounds from `elapsedMs` into the film on: each one still to come goes on the audio clock.
    Gives back a function that fades the sound out and lets the audio go. */
export function playFilmSounds(sounds: readonly FilmSound[], elapsedMs: number): () => void {
  const audio = new AudioContext();
  const volume = audio.createGain();
  volume.connect(audio.destination);
  const startsAt = audio.currentTime + START_GAP_SECONDS;
  for (const sound of sounds) {
    if (sound.at < elapsedMs) continue;
    playTone(audio, volume, startsAt + (sound.at - elapsedMs) / 1000, sound);
  }
  return () => {
    volume.gain.setTargetAtTime(0, audio.currentTime, FADE_SECONDS / 3);
    window.setTimeout(() => void audio.close(), FADE_SECONDS * 1000 * 2);
  };
}
