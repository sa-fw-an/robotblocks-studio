import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

type ListSearchProps = {
  label: string;
  search: string;
  setSearch: (search: string) => void;
  // Takes the focus as it opens, like the box in Settings.
  isFocusedAtStart?: boolean;
};

/** The search box above a list, like Tools or Settings: typing keeps only the matching rows. It stays at the top while
    the list scrolls under it. Escape empties it first; an empty box leaves Escape to what is around it. */
export function ListSearch(props: ListSearchProps): ReactNode {
  const { label, search, setSearch, isFocusedAtStart = false } = props;
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isFocusedAtStart) box.current?.focus();
  }, [isFocusedAtStart]);
  return (
    <div className="rbs-list-search-bar">
      <input
        ref={box}
        type="search"
        className="rbs-list-search"
        aria-label={label}
        placeholder={label}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || search === '') return;
          event.preventDefault();
          setSearch('');
        }}
      />
    </div>
  );
}
