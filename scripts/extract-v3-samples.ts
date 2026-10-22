import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Turns Music Blocks v3's base64 samples into MP3 files (07 §10.3). Needs ffmpeg on the PATH.
// Run: node scripts/extract-v3-samples.ts <path to mbv3/sounds/samples>

const SOUND_FOLDER = 'plugins/sound/samples';
const DRUMS_FOLDER = 'plugins/drums/samples';
const WAV_DATA = /data:audio\/wav;base64,([A-Za-z0-9+/=]+)/g;
// LAME's variable bit rate level 5 is about 130 kbit/s for stereo, and less for mono.
const MP3_QUALITY = '5';
// Quieter than this at the start counts as silence, and is cut so a note starts on time (07 §10.3).
const START_SILENCE = '-60dB';
const BYTES_PER_KB = 1024;

// Each v3 file, the folder it goes to, and the names of the files it makes (v3's mandolin holds three).
const SAMPLES: [v3File: string, folder: string, names: string[]][] = [
  ['piano', SOUND_FOLDER, ['piano']],
  ['violin', SOUND_FOLDER, ['violin']],
  ['viola', SOUND_FOLDER, ['viola']],
  ['doublebass', SOUND_FOLDER, ['double-bass']],
  ['cello', SOUND_FOLDER, ['cello']],
  ['flute', SOUND_FOLDER, ['flute']],
  ['clarinet', SOUND_FOLDER, ['clarinet']],
  ['saxophone', SOUND_FOLDER, ['saxophone']],
  ['trumpet', SOUND_FOLDER, ['trumpet']],
  ['oboe', SOUND_FOLDER, ['oboe']],
  ['trombone', SOUND_FOLDER, ['trombone']],
  ['tuba', SOUND_FOLDER, ['tuba']],
  ['guitar', SOUND_FOLDER, ['guitar']],
  ['acguit', SOUND_FOLDER, ['acoustic-guitar']],
  ['bass', SOUND_FOLDER, ['bass']],
  ['banjo', SOUND_FOLDER, ['banjo']],
  ['koto', SOUND_FOLDER, ['koto']],
  ['dulcimer', SOUND_FOLDER, ['dulcimer']],
  ['electricguitar', SOUND_FOLDER, ['electric-guitar']],
  ['bassoon', SOUND_FOLDER, ['bassoon']],
  ['celeste', SOUND_FOLDER, ['celeste']],
  ['vibraphone', SOUND_FOLDER, ['vibraphone']],
  ['xylophone', SOUND_FOLDER, ['xylophone']],
  ['sitar', SOUND_FOLDER, ['sitar']],
  ['harmonium', SOUND_FOLDER, ['harmonium']],
  ['mandolin', SOUND_FOLDER, ['mandolin-a4', 'mandolin-a5', 'mandolin-a6']],
  ['kick', DRUMS_FOLDER, ['kick']],
  ['snare', DRUMS_FOLDER, ['snare']],
  ['tom', DRUMS_FOLDER, ['tom']],
  ['floortom', DRUMS_FOLDER, ['floor-tom']],
  ['bassdrum', DRUMS_FOLDER, ['bass-drum']],
  ['cup', DRUMS_FOLDER, ['cup-drum']],
  ['darbuka', DRUMS_FOLDER, ['darbuka-drum']],
  ['japanese_drum', DRUMS_FOLDER, ['taiko']],
  ['hihat', DRUMS_FOLDER, ['hi-hat']],
  ['ridebell', DRUMS_FOLDER, ['ride-bell']],
  ['cowbell', DRUMS_FOLDER, ['cow-bell']],
  ['triangle', DRUMS_FOLDER, ['triangle-bell']],
  ['fingercymbal', DRUMS_FOLDER, ['finger-cymbals']],
  ['chime', DRUMS_FOLDER, ['chime']],
  ['gong', DRUMS_FOLDER, ['gong']],
  ['clang', DRUMS_FOLDER, ['clang']],
  ['crash', DRUMS_FOLDER, ['crash']],
  ['bottle', DRUMS_FOLDER, ['bottle']],
  ['clap', DRUMS_FOLDER, ['clap']],
  ['slap', DRUMS_FOLDER, ['slap']],
  ['splash', DRUMS_FOLDER, ['splash']],
  ['bubbles', DRUMS_FOLDER, ['bubbles']],
  ['raindrop', DRUMS_FOLDER, ['raindrop']],
  ['cat', DRUMS_FOLDER, ['cat']],
  ['cricket', DRUMS_FOLDER, ['cricket']],
  ['dog', DRUMS_FOLDER, ['dog']],
  ['duck', DRUMS_FOLDER, ['duck']],
];

function toMp3(wavFile: string, mp3File: string): void {
  const trimStart = `silenceremove=start_periods=1:start_threshold=${START_SILENCE}`;
  const options = ['-y', '-loglevel', 'error', '-i', wavFile, '-af', trimStart];
  execFileSync('ffmpeg', [...options, '-codec:a', 'libmp3lame', '-q:a', MP3_QUALITY, mp3File]);
}

// Returns how many bytes of WAV went in and how many bytes of MP3 came out.
function extractOne(v3Folder: string, workFolder: string, sample: (typeof SAMPLES)[number]) {
  const [v3File, folder, names] = sample;
  const script = readFileSync(join(v3Folder, `${v3File}.js`), 'utf8');
  const wavs = [...script.matchAll(WAV_DATA)].map(([, base64 = '']) =>
    Buffer.from(base64, 'base64'),
  );
  if (wavs.length !== names.length) {
    throw new Error(`${v3File}.js holds ${wavs.length} samples, expected ${names.length}`);
  }
  let sizes = { wav: 0, mp3: 0 };
  wavs.forEach((wav, index) => {
    const wavFile = join(workFolder, `${names[index]}.wav`);
    const mp3File = join(folder, `${names[index]}.mp3`);
    writeFileSync(wavFile, wav);
    toMp3(wavFile, mp3File);
    sizes = { wav: sizes.wav + wav.length, mp3: sizes.mp3 + statSync(mp3File).size };
  });
  return sizes;
}

function extractAll(v3Folder: string): void {
  const workFolder = mkdtempSync(join(tmpdir(), 'v3-samples-'));
  let totals = { wav: 0, mp3: 0 };
  for (const sample of SAMPLES) {
    const sizes = extractOne(v3Folder, workFolder, sample);
    totals = { wav: totals.wav + sizes.wav, mp3: totals.mp3 + sizes.mp3 };
  }
  rmSync(workFolder, { recursive: true });
  const kb = (bytes: number): string => `${Math.round(bytes / BYTES_PER_KB)} KB`;
  process.stdout.write(`${SAMPLES.length} v3 files: ${kb(totals.wav)} of WAV, `);
  process.stdout.write(`${kb(totals.mp3)} of MP3\n`);
}

const v3Folder = process.argv[2];
if (v3Folder === undefined) throw new Error('Give the path to mbv3/sounds/samples');
extractAll(v3Folder);
