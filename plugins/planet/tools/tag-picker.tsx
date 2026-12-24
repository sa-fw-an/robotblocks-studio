import { useEffect, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { listTags } from '../explore-calls';
import { splitTags } from '../read-projects';
import type { Planet } from './use-planet';

// A few tags say what a project is; many make every search find it.
const MOST_TAGS = 5;
const MOST_TAG_CHARS = 24;
// Enough tags already used on Planet to choose from at a glance.
const SHOWN_TAGS = 10;

type TagPickerProps = { planet: Planet; chosen: string[]; choose: (tags: string[]) => void };

// The tags others use most, so projects share the same words. The picker works with none.
function useUsedTags(planet: Planet): string[] {
  const [tags, setTags] = useState<string[]>([]);
  useEffect(() => {
    let isShown = true;
    void listTags(planet.server).then((answer) => {
      if (isShown && answer.isOk) setTags(answer.value.slice(0, SHOWN_TAGS).map((tag) => tag.name));
    });
    return () => {
      isShown = false;
    };
  }, [planet.server]);
  return tags;
}

type ChipsProps = {
  label: string;
  shown: string[];
  chosen: string[];
  toggle: (tag: string) => void;
};

function TagChips({ label, shown, chosen, toggle }: ChipsProps): ReactNode {
  return (
    <div className="planet-chips" role="group" aria-label={label}>
      {shown.map((tag) => (
        <button
          key={tag}
          type="button"
          aria-pressed={chosen.includes(tag)}
          onClick={() => {
            toggle(tag);
          }}
        >
          {tag}
          {chosen.includes(tag) && <Icon name="close" />}
        </button>
      ))}
    </div>
  );
}

type NewTagProps = { planet: Planet; isFull: boolean; add: (typed: string) => void };

// A box for a tag nobody used yet, and Add beside it. Enter adds too.
function NewTag({ planet, isFull, add }: NewTagProps): ReactNode {
  const [typed, setTyped] = useState('');
  const find = (key: string) => planet.api.text.find(`shareDialog.${key}`);
  const addTyped = () => {
    add(typed);
    setTyped('');
  };
  const addOnEnter = (event: KeyboardEvent) => {
    // While an input method builds a word, Enter picks the word instead.
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!isFull && typed.trim() !== '') addTyped();
  };
  return (
    <div className="planet-tag-add">
      <input
        type="text"
        value={typed}
        aria-label={find('newTag')}
        placeholder={find('newTag')}
        maxLength={MOST_TAG_CHARS}
        onKeyDown={addOnEnter}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
      <button
        type="button"
        className="planet-button"
        disabled={isFull || typed.trim() === ''}
        onClick={addTyped}
      >
        {find('addTag')}
      </button>
    </div>
  );
}

/** Tags for Share on Planet and Edit details: chips of the tags used most, which press on and off (a picked one shows a cross), and a box for a new one. */
export function TagPicker({ planet, chosen, choose }: TagPickerProps): ReactNode {
  const used = useUsedTags(planet);
  const find = (key: string) => planet.api.text.find(`shareDialog.${key}`);
  const isFull = chosen.length >= MOST_TAGS;
  const toggle = (tag: string) => {
    if (chosen.includes(tag)) choose(chosen.filter((each) => each !== tag));
    else if (!isFull) choose([...chosen, tag]);
  };
  const add = (typed: string) => {
    const added = splitTags(typed.replace(/\s+/g, '-')).filter((tag) => !chosen.includes(tag));
    choose([...chosen, ...added].slice(0, MOST_TAGS));
  };
  const shown = [...new Set([...chosen, ...used])];
  return (
    <div className="planet-field">
      <span className="planet-label">{find('tags')}</span>
      {shown.length > 0 && (
        <TagChips label={find('tags')} shown={shown} chosen={chosen} toggle={toggle} />
      )}
      <NewTag planet={planet} isFull={isFull} add={add} />
      <p className="planet-quiet">{find('tagsNote').replace('{count}', String(MOST_TAGS))}</p>
    </div>
  );
}
