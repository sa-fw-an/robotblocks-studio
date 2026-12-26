import { useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { WIDEST_LINE } from '../song-lines';
import type { SongLine } from '../song-lines';
import { lineNow, secondsToWait, syllableState } from '../song-moment';
import type { SongPlace } from '../song-moment';
import type { Voice } from '../song-voices';
import { spaceBetween } from '../song-words';
import { useShrinkToFit } from './use-shrink-to-fit';

/** What the words need to draw: the voices to show, the run time, and the count before the song. */
export type SongWordsProps = {
  api: PluginApi;
  voices: readonly Voice[];
  now: number;
  isRunning: boolean;
  count: number | undefined;
};

// With one voice, its next line moves up this long before it starts, and the line before it stays above.
const LEAD_SECONDS = 0.4;
// A few short lines still get no bigger than a line of this many letters would.
const NARROWEST_FIT = 14;

type WordSizes = CSSProperties & Record<'--letters' | '--row-count', number>;

type LinePlace = 'before' | 'now' | 'next';

function LineView({ line, place, at }: { line: SongLine; place: SongPlace; at: LinePlace }) {
  return (
    <p className="sing-along-line" data-place={at} dir="auto">
      <span>
        {line.words.map((word, index) => {
          const before = line.words[index - 1];
          return (
            <span key={word.syllables[0]?.from}>
              {before === undefined ? '' : spaceBetween(before, word)}
              {word.syllables.map((syllable) => (
                <span key={syllable.from} data-state={syllableState(syllable, place)}>
                  {syllable.text}
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </p>
  );
}

// Time never passes the next note before it is heard, so a program held up, or run slowly, keeps its line.
function placeOf(voice: Voice, now: number): SongPlace {
  const next = voice.notes[voice.heard + 1];
  return {
    heard: voice.heard,
    isSounding: voice.isSounding,
    now: next === undefined ? now : Math.min(now, next.at),
  };
}

function waitWords({ api, count }: SongWordsProps, seconds: number | undefined): string {
  if (count !== undefined) return api.text.find('startsIn').replace('{seconds}', String(count));
  if (seconds === undefined) return '';
  return api.text.find('singingIn').replace('{seconds}', String(seconds));
}

function VoiceView({ voice, ...props }: SongWordsProps & { voice: Voice }): ReactNode {
  const isAlone = props.voices.length === 1;
  const place = placeOf(voice, props.now);
  const index = lineNow(voice.lines, place, isAlone ? LEAD_SECONDS : 0);
  const seconds = props.isRunning ? secondsToWait(voice.lines, place, index) : undefined;
  const rows: [LinePlace, SongLine | undefined][] = [
    ['before', voice.lines[index - 1]],
    ['now', voice.lines[index]],
    ['next', voice.lines[index + 1]],
  ];
  const shownRows = isAlone ? rows : rows.slice(1);
  return (
    <div className="sing-along-voice">
      <p className="sing-along-wait">
        {!isAlone && voice.name !== '' && <b dir="auto">{voice.name}</b>}
        <span>{waitWords(props, seconds)}</span>
      </p>
      {/* A new key for each line draws the rows afresh, which glides them up by one. */}
      <div key={index} className="sing-along-rows" data-glides={index > 0 || undefined}>
        {shownRows.map(([at, line]) =>
          line === undefined ? (
            <p key={at} className="sing-along-line" />
          ) : (
            <LineView key={at} line={line} place={place} at={at} />
          ),
        )}
      </div>
    </div>
  );
}

function widestLine(voices: readonly Voice[]): number {
  return voices
    .flatMap((voice) => voice.lines)
    .reduce((widest, line) => Math.max(widest, line.width), NARROWEST_FIT);
}

/** The words, large: the line to sing now, the one before and the next, with the syllable being sung lit. */
export function SongWordsView(props: SongWordsProps): ReactNode {
  const area = useRef<HTMLDivElement>(null);
  useShrinkToFit(area);
  const { voices } = props;
  const letters = Math.min(widestLine(voices), WIDEST_LINE);
  const rowCount = voices.length === 1 ? 3 : voices.length * 2;
  const sizes: WordSizes = { '--letters': letters, '--row-count': rowCount };
  // Screen readers read the whole song from the plain list instead, as these words change all the time.
  return (
    <div ref={area} className="sing-along-words" style={sizes} aria-hidden="true">
      {voices.map((voice) => (
        <VoiceView key={voice.key} {...props} voice={voice} />
      ))}
    </div>
  );
}
