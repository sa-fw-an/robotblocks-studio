import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { downloadFile } from '@rbs/plugin-api';
import type { PluginInfo } from '@rbs/plugin-api';
import { Icon, pluginIcon } from '../window/icons';
import { fillWords } from '../window/language-files';
import { exportProject } from './export-project';
import type { ExportParts } from './export-project';

type ExportListProps = {
  parts: ExportParts;
  plugins: readonly PluginInfo[];
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
};

// Makes one file at a time, and says how it went in the list and through the one announcer (09 §13.1).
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
      downloadFile(file.fileName, file.bytes, file.type);
      tell('window.export.done', name, 'polite');
    } catch {
      tell('window.export.failed', name, 'assertive');
    }
    setIsWorking(false);
  }
  return { isWorking, status, exportAs };
}

/** One button per file type the plugins can export, with its plugin's icon. Picking one makes the file and downloads it (09 §7). */
export function ExportList(props: ExportListProps): ReactNode {
  const { isWorking, status, exportAs } = useExport(props);
  return (
    <>
      <p>{status}</p>
      <ul className="rbs-export-list">
        {[...props.parts.kernel.registry.exporters].map(([exporter, definition]) => {
          const name = props.findText(definition.label);
          const plugin = props.plugins.find((info) => exporter.startsWith(`${info.name}.`));
          return (
            <li key={exporter}>
              <button
                type="button"
                disabled={isWorking}
                onClick={() => void exportAs(exporter, name)}
              >
                <Icon name={pluginIcon(plugin?.icon)} />
                <span>{name}</span>
                <span className="rbs-export-extension">{`.${definition.extension}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
