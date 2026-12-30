import './guide.css';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import type { HelpPageDefinition } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { ListSearch } from '../window/ListSearch';
import { hasSearch } from '../window/word-order';
import type { BlockEditor } from './block-editor';
import { GuidePage } from './guide-page';
import { pageLines } from './guide-words';

/** A page with its full name, like `sea.sailing`. */
type ListedPage = { fullName: string; page: HelpPageDefinition };

/** A page the list shows, with one line of it: what it is about, or the line the search found. */
type ListRow = ListedPage & { line: string };

function listRows(editor: BlockEditor, pages: readonly ListedPage[], search: string): ListRow[] {
  return pages.flatMap((listed) => {
    const [title = '', about = '', ...lines] = pageLines(editor.findText, listed.page);
    if (hasSearch(`${title} ${about}`, search)) return [{ ...listed, line: about }];
    const found = lines.find((line) => hasSearch(line, search));
    return found === undefined ? [] : [{ ...listed, line: found }];
  });
}

type PageListProps = {
  editor: BlockEditor;
  rows: readonly ListRow[];
  // The page the reader came back from, whose row takes the focus.
  cameFrom: string | undefined;
  open: (fullName: string) => void;
};

function PageList({ editor, rows, cameFrom, open }: PageListProps): ReactNode {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-page="${cameFrom ?? ''}"]`)?.focus();
  }, [cameFrom]);
  if (rows.length === 0) {
    return <EmptyState icon="book" words={editor.findText('window.guide.noMatches')} />;
  }
  return (
    <ul ref={list} className="rbs-guide-list">
      {rows.map(({ fullName, page, line }) => (
        <li key={fullName}>
          <button
            type="button"
            className="rbs-guide-row"
            data-page={fullName}
            onClick={() => {
              open(fullName);
            }}
          >
            <strong>{editor.findText(`${page.words}.title`)}</strong>
            <span>{line}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

type GuideProps = {
  editor: BlockEditor;
  // The Guide closes, and a phone shows its blocks, once an example is taken out.
  showBlocks: () => void;
};

/** Help ▸ Guide: the pages plugins add, to read or search, with stacks of blocks to try. It opens again at the page it was left at. */
export function Guide({ editor, showBlocks }: GuideProps): ReactNode {
  const [search, setSearch] = useState('');
  const [cameFrom, setCameFrom] = useState<string>();
  const openName = useStore(editor.workspace, (state) => state.guidePage);
  const pages = [...editor.registry.helpPages].map(([fullName, page]) => ({ fullName, page }));
  const openPage = (guidePage: string | undefined) => {
    editor.workspace.setState({ guidePage });
  };
  const place = pages.findIndex(({ fullName }) => fullName === openName);
  const shown = pages[place];
  if (shown !== undefined) {
    return (
      <GuidePage
        editor={editor}
        page={shown.page}
        previous={pages[place - 1]?.page}
        next={pages[place + 1]?.page}
        open={(page) => {
          openPage(pages.find((listed) => listed.page === page)?.fullName);
        }}
        backToList={() => {
          setCameFrom(shown.fullName);
          openPage(undefined);
        }}
        showBlocks={showBlocks}
      />
    );
  }
  const { findText } = editor;
  const rows = listRows(editor, pages, search);
  return (
    <>
      <ListSearch label={findText('window.guide.search')} search={search} setSearch={setSearch} />
      <PageList editor={editor} rows={rows} cameFrom={cameFrom} open={openPage} />
    </>
  );
}
