import type { ReactNode } from 'react';

type ListSearchProps = { label: string; search: string; setSearch: (search: string) => void };

/** The search box above a list in a dialog, like Tools or Export: typing keeps only the matching rows.
    It stays at the top while the list scrolls under it. */
export function ListSearch({ label, search, setSearch }: ListSearchProps): ReactNode {
  return (
    <div className="rbs-list-search-bar">
      <input
        type="search"
        className="rbs-list-search"
        aria-label={label}
        placeholder={label}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
    </div>
  );
}
