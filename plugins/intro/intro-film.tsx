import './intro.css';
import { useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import type { IntroProps, PluginApi } from '@rbs/plugin-api';
import { FILM_PAGE } from './colors';
import { FilmTitle } from './film-title';
import { STORY_BLOCKS } from './film-times';
import type { FilmWords } from './film/start-film';
import { useBeats } from './use-beats';
import type { FilmWordsNow } from './use-beats';
import { useFilm } from './use-film';
import { useFilmSound } from './use-film-sound';

function readWords(api: PluginApi): FilmWords {
  return {
    blockLabels: STORY_BLOCKS.map((block) => api.text.find(block.label)),
    titleLines: [api.text.find('titleLines.first'), api.text.find('titleLines.second')],
  };
}

// The intro's own buttons keep their presses: they must not also reach the intro, where any press leaves.
function keepPress(event: MouseEvent | KeyboardEvent): void {
  if ('key' in event && event.key !== 'Enter' && event.key !== ' ') return;
  event.stopPropagation();
}

type SoundSwitch = { isOn: boolean; toggle: () => void };

function SoundButton({ api, sound }: { api: PluginApi; sound: SoundSwitch }): ReactNode {
  return (
    <button
      type="button"
      className="rbs-intro-film-button"
      aria-pressed={sound.isOn}
      onKeyDown={keepPress}
      onClick={(event) => {
        keepPress(event);
        sound.toggle();
      }}
    >
      {api.text.find(sound.isOn ? 'soundOn' : 'soundOff')}
    </button>
  );
}

// The black bars above and below the film; the bottom one holds the captions, read out as they come.
function Letterbox({ api, now }: { api: PluginApi; now: FilmWordsNow }): ReactNode {
  return (
    <>
      <div className="intro-bar" data-side="top" />
      <div className="intro-bar" data-side="bottom" aria-live="polite">
        {now.caption !== undefined && (
          <p
            key={now.caption}
            className="intro-caption"
            data-shown={now.isCaptionShown ? true : undefined}
          >
            {api.text.find(now.caption)}
          </p>
        )}
      </div>
    </>
  );
}

// In the still frame nothing moves, so a button says how to go on. It takes focus, so Enter goes on too.
// It shows at once, not when the 3D frame behind it has loaded, which can take seconds on a slow computer.
function ContinueButton({ api, end }: { api: PluginApi; end: () => void }): ReactNode {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
  }, []);
  return (
    <button ref={button} type="button" className="intro-continue" onClick={end}>
      {api.text.find('continue')}
    </button>
  );
}

/** The intro film: a quiet dusk world wakes up as code blocks snap together, the turtle draws the logo, and the title
    comes up beside it.
    The 3D world plays in the middle; letterbox bars, captions, the title's line, Sound and Skip sit on top. */
export function IntroFilm({ api, isStill, skipButton, end, fail }: IntroProps): ReactNode {
  const host = useRef<HTMLDivElement>(null);
  const words = useRef(readWords(api)).current;
  const letterCount = Array.from(words.titleLines.join('')).length;
  const film = useFilm(host, words, isStill, fail);
  const isPlaying = film.startedAt !== undefined;
  const now = useBeats(isPlaying && !isStill, letterCount, end);
  const sound = useFilmSound(film.startedAt, letterCount);
  return (
    <div
      className="intro-film"
      data-still={isStill ? true : undefined}
      data-playing={isPlaying ? true : undefined}
      data-flat-title={film.hasFlatTitle ? true : undefined}
      style={{ background: FILM_PAGE.bars, color: FILM_PAGE.words }}
    >
      <div ref={host} className="intro-world" aria-hidden="true" />
      <FilmTitle
        name={api.text.find('name')}
        lines={words.titleLines}
        tagline={api.text.find('tagline')}
        isTaglineShown={now.isTaglineShown || isStill}
        action={isStill && <ContinueButton api={api} end={end} />}
      />
      <Letterbox api={api} now={now} />
      <div className="intro-controls">
        <SoundButton api={api} sound={sound} />
        {skipButton}
      </div>
    </div>
  );
}
