import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { listTags, ORDERS } from '../explore-calls';
import type { ListQuery } from '../explore-calls';
import type { TagChoice } from '../read-projects';
import type { Planet } from './use-planet';

type FiltersProps = { planet: Planet; query: ListQuery; search: (query: ListQuery) => void };

type Chip = { value: string; words: string };

// The tags Planet shows first, as the server picks them. Explore works with none, so a failure shows none.
function useShownTags(planet: Planet): TagChoice[] {
  const [tags, setTags] = useState<TagChoice[]>([]);
  useEffect(() => {
    let isShown = true;
    void listTags(planet.server).then((answer) => {
      if (isShown && answer.isOk) setTags(answer.value.filter((tag) => tag.isShownFirst));
    });
    return () => {
      isShown = false;
    };
  }, [planet.server]);
  return tags;
}

type ChipsProps = { label: string; chips: Chip[]; chosen: string; choose: (value: string) => void };

/** A row of chips to pick one of; the chosen one is pressed, with a soft accent fill. */
function Chips({ label, chips, chosen, choose }: ChipsProps): ReactNode {
  return (
    <div className="planet-chips" role="group" aria-label={label}>
      {chips.map((chip) => (
        <button
          key={chip.value}
          type="button"
          aria-pressed={chip.value === chosen}
          onClick={() => {
            choose(chip.value);
          }}
        >
          {chip.words}
        </button>
      ))}
    </div>
  );
}

// A search or one maker's projects have an order of their own, so while one shows, it says so instead of the tags and
// order, with the way back to everything.
function ListNote({ planet, query, search }: FiltersProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`find.${key}`);
  const isSearch = query.text.trim() !== '';
  const words = isSearch
    ? find('searching').replace('{words}', () => query.text)
    : find('byMaker').replace('{maker}', () => query.maker);
  return (
    <div className="planet-filters">
      <h3 className="planet-search-note">{words}</h3>
      <button
        type="button"
        className="planet-button is-quiet"
        onClick={() => {
          search({ ...query, text: '', maker: '' });
        }}
      >
        <Icon name="close" />
        {find(isSearch ? 'clearSearch' : 'everyone')}
      </button>
    </div>
  );
}

/** Explore's filters: the tags Planet shows first, and the order. Each chip searches at once. */
export function ExploreFilters(props: FiltersProps): ReactNode {
  const { planet, query, search } = props;
  const find = (key: string) => planet.api.text.find(`find.${key}`);
  const tags = useShownTags(planet);
  if (query.text.trim() !== '' || query.maker !== '') return <ListNote {...props} />;
  const tagChips = [
    { value: '', words: find('allTags') },
    ...tags.map((tag) => ({ value: tag.name, words: tag.words })),
  ];
  const orderChips = ORDERS.map((order) => ({ value: order, words: find(order) }));
  return (
    <div className="planet-filters">
      <Chips
        label={find('tagsLabel')}
        chips={tagChips}
        chosen={query.tag}
        choose={(tag) => {
          search({ ...query, tag });
        }}
      />
      <div className="planet-sort">
        <span className="planet-label" aria-hidden="true">
          {find('sort')}
        </span>
        <Chips
          label={find('sort')}
          chips={orderChips}
          chosen={query.order}
          choose={(order) => {
            const found = ORDERS.find((each) => each === order);
            if (found !== undefined) search({ ...query, order: found });
          }}
        />
      </div>
    </div>
  );
}
