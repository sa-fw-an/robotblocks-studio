import type { ReactNode } from 'react';
import { PlainWords } from './plain-words';
import { SongWordsView } from './song-words-view';
import type { SongWordsProps } from './song-words-view';

/** The words of the voices shown, large for the eye and as plain text for screen readers. */
export function WordsScreen(props: SongWordsProps): ReactNode {
  const { api, voices } = props;
  if (voices.length === 0) {
    return <p className="sing-along-nothing">{api.text.find('wordsComing')}</p>;
  }
  return (
    <>
      <SongWordsView {...props} />
      {voices.map((voice) => (
        <PlainWords
          key={voice.key}
          title={voice.name === '' ? api.text.find('allWords') : voice.name}
          lines={voice.lines}
        />
      ))}
    </>
  );
}
