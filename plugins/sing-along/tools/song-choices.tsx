import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { Voice } from '../song-voices';
import type { VerseChoice } from '../verse-turns';

/** The value of the voice dropdown for every voice together. Block ids are never empty. */
export const EVERY_VOICE = '';
const TURNS = 'turns';

type SongChoicesProps = {
  api: PluginApi;
  voices: readonly Voice[];
  stack: string;
  setStack: (stack: string) => void;
  verseCount: number;
  verse: VerseChoice;
  setVerse: (verse: VerseChoice) => void;
};

function numbered(words: string, number: number): string {
  return words.replace('{number}', String(number));
}

function voiceOptions(api: PluginApi, voices: readonly Voice[]) {
  // A stack that plays many times, as when it hears a message, is one voice.
  const byStack = new Map(voices.map((voice) => [voice.stack, voice.name]));
  const names = [...byStack.values()];
  const named = [...byStack].map(([stack, name], index) => {
    const number = numbered(api.text.find('voiceNumber'), index + 1);
    // Two voices with the same name get their number too, so no two read alike.
    const isShared = names.indexOf(name) !== names.lastIndexOf(name);
    const fullName = isShared ? `${name} (${number})` : name;
    return { value: stack, label: name === '' ? number : fullName };
  });
  return [{ value: EVERY_VOICE, label: api.text.find('everyVoice') }, ...named];
}

function verseOptions(api: PluginApi, verseCount: number) {
  const verses = Array.from({ length: verseCount }, (_verse, index) => ({
    value: String(index + 1),
    label: numbered(api.text.find('verseNumber'), index + 1),
  }));
  return [{ value: TURNS, label: api.text.find('verseTurns') }, ...verses];
}

/** Whose words to show, and which verse. Each choice shows only when there is something to choose. */
export function SongChoices(props: SongChoicesProps): ReactNode {
  const { api, voices, verseCount } = props;
  const voiceList = voiceOptions(api, voices);
  const hasVoices = voiceList.length > 2;
  if (!hasVoices && verseCount < 2) return null;
  return (
    <div className="rbs-tool-row sing-along-choices">
      {hasVoices && (
        <Dropdown
          label={api.text.find('voiceLabel')}
          options={voiceList}
          value={props.stack}
          onChange={props.setStack}
        />
      )}
      {verseCount > 1 && (
        <Dropdown
          label={api.text.find('verseLabel')}
          options={verseOptions(api, verseCount)}
          value={String(props.verse)}
          onChange={(value) => {
            props.setVerse(value === TURNS ? TURNS : Number(value));
          }}
        />
      )}
    </div>
  );
}
