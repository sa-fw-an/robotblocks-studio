import { exportAndDownload } from '../export/export-download';
import type { AppWindowProps } from './app-window-props';
import { actionsFromWindow } from './project-actions';

/** A plugin's shortcut saves with one of its exporters, by full name, named in the announcements by the exporter's label. */
export function exportFromKey(props: AppWindowProps, exporter: string): void {
  const definition = props.kernel.registry.exporters.get(exporter);
  if (definition === undefined) return;
  const parts = actionsFromWindow(props);
  void exportAndDownload(parts, exporter, props.findText(definition.label));
}
