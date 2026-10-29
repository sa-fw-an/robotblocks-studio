import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { noteValueText } from './recording';
import type { RecordedNote } from './recording';
import { keyText } from './tool-keys';

const LIST_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
  margin: 0,
  padding: 0,
  listStyle: 'none',
};
// Small rounded boxes, never pills (09 §8.3).
const NOTE_STYLE: CSSProperties = {
  padding: '2px 8px',
  border: '1px solid var(--ui-border)',
  borderRadius: 'var(--rbs-radius-badge)',
  background: 'var(--ui-bg)',
};

/** The notes recorded so far, each with its pitches (or rest) and its note value, like v3's note table in a line. */
export function RecordedNotes({
  api,
  notes,
}: {
  api: PluginApi;
  notes: readonly RecordedNote[];
}): ReactNode {
  if (notes.length === 0) {
    return <p style={{ margin: 0, color: 'var(--ui-muted)' }}>{api.text.find('hint')}</p>;
  }
  return (
    <ol aria-label={api.text.find('recorded')} style={LIST_STYLE}>
      {notes.map((note, index) => {
        const hertzWords = api.text.find('hertzKey');
        const pitches =
          note.keys.length === 0
            ? api.text.find('rest')
            : note.keys.map((key) => keyText(key, hertzWords)).join(' + ');
        return (
          <li key={index} style={NOTE_STYLE}>
            {`${pitches} · ${noteValueText(note.sixteenths)}`}
          </li>
        );
      })}
    </ol>
  );
}
