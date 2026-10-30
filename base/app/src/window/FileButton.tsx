import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';

type FileButtonProps = {
  label: string;
  icon: IconName;
  accept: string;
  onFile: (file: File) => void;
};

/** A button that opens the browser's file picker. The real file input is hidden inside it, so its label names it. */
export function FileButton({ label, icon, accept, onFile }: FileButtonProps): ReactNode {
  return (
    <label className="rbs-file-button">
      <Icon name={icon} />
      {label}
      <input
        className="rbs-hidden"
        type="file"
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so picking the same file again still counts.
          event.target.value = '';
          if (file !== undefined) onFile(file);
        }}
      />
    </label>
  );
}
