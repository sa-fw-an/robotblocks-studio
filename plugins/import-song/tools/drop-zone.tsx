import { useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';

type DropZoneProps = {
  api: PluginApi;
  types: string;
  choose: () => void;
  drop: (file: File) => void;
};

/** A big target to drop a music file on, or to press to choose one. */
export function DropZone({ api, types, choose, drop }: DropZoneProps): ReactNode {
  const [isOver, setIsOver] = useState(false);
  // The browser opens a dropped file itself unless the drag is taken here.
  const takeDrag = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(true);
  };
  return (
    <button
      type="button"
      className="import-drop"
      data-over={isOver || undefined}
      onClick={choose}
      onDragOver={takeDrag}
      onDragLeave={() => {
        setIsOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsOver(false);
        const file = event.dataTransfer.files[0];
        if (file !== undefined) drop(file);
      }}
    >
      <Icon name="upload" />
      <b>{api.text.find('dropHere')}</b>
      <span>{api.text.find('dropTypes').replace('{types}', types)}</span>
    </button>
  );
}
