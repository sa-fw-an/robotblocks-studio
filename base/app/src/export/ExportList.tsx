import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { downloadFile, Icon, pluginIcon } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import { EmptyState } from '../window/EmptyState';
import { fillWords } from '../window/language-files';
import { ListSearch } from '../window/ListSearch';
import { hasSearch, inWordOrder } from '../window/word-order';
import { exportProject } from './export-project';
import type { ExportParts } from './export-project';

type ExportListProps = {
  parts: ExportParts;
  plugins: readonly PluginInfo[];
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
};

// Makes one file at a time, and says how it went in the list and through the one announcer.
function useExport({ parts, findText, announcer }: ExportListProps) {
  const [isWorking, setIsWorking] = useState(false);
  const [status, setStatus] = useState('');
  function tell(key: string, name: string, loudness: 'polite' | 'assertive'): void {
    const words = fillWords(findText(key), { name });
    setStatus(words);
    announcer.announce(words, loudness);
  }
  async function exportAs(exporter: string, name: string): Promise<void> {
    setIsWorking(true);
    setStatus(fillWords(findText('window.export.working'), { name }));
    try {
      const file = await exportProject(parts, exporter, findText('storage.untitled'));
      // An exporter with nothing to save has said why, so the list adds no second message.
      if (file === undefined) {
        setStatus('');
      } else {
        downloadFile(file.fileName, file.bytes, file.type);
        tell('window.export.done', name, 'polite');
      }
    } catch (error) {
      tell('window.export.failed', name, 'assertive');
      // A failed exporter is a bug, so after the user is told it still reaches the failure notice and the log.
      window.reportError(error);
    }
    setIsWorking(false);
  }
  return { isWorking, status, exportAs };
}

// Each exporter with its shown name and its plugin's icon, A to Z, keeping only those that match the search.
function listShown(props: ExportListProps, search: string) {
  const exporters = [...props.parts.kernel.registry.exporters].map(([exporter, definition]) => {
    const plugin = props.plugins.find((info) => exporter.startsWith(`${info.name}.`));
    return {
      exporter,
      name: props.findText(definition.label),
      extension: definition.extension,
      icon: pluginIcon(plugin?.icon),
    };
  });
  return inWordOrder(exporters, (entry) => entry.name).filter((entry) =>
    hasSearch(entry.name, search),
  );
}

/** One button per file type the plugins can export, A to Z, under a search box. Picking one makes the file and downloads it. */
export function ExportList(props: ExportListProps): ReactNode {
  const { isWorking, status, exportAs } = useExport(props);
  const [search, setSearch] = useState('');
  const shown = listShown(props, search);
  return (
    <>
      <p>{status}</p>
      <ListSearch
        label={props.findText('window.export.search')}
        search={search}
        setSearch={setSearch}
      />
      {shown.length === 0 && (
        <EmptyState icon="download" words={props.findText('window.export.noMatches')} />
      )}
      <ul className="rbs-export-list">
        {shown.map((entry) => (
          <li key={entry.exporter}>
            <button
              type="button"
              disabled={isWorking}
              onClick={() => void exportAs(entry.exporter, entry.name)}
            >
              <Icon name={entry.icon} />
              <span>{entry.name}</span>
              <span className="rbs-export-extension">{`.${entry.extension}`}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
