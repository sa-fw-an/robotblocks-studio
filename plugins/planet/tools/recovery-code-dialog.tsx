import type { ReactNode } from 'react';
import { DialogBox, downloadFile, Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SessionWithCode } from '../account-calls';
import { copyText, useCopying } from './copy-text';

type CodeProps = { api: PluginApi; made: SessionWithCode; close: () => void };

function saveCode(api: PluginApi, { username, recoveryCode }: SessionWithCode): void {
  const words = api.text
    .find('recoveryCode.file')
    .replace('{username}', username)
    .replace('{code}', recoveryCode);
  downloadFile(`planet-${username}.txt`, `${words}\n`, 'text/plain');
}

function CodeButtons({ api, made }: Pick<CodeProps, 'api' | 'made'>): ReactNode {
  const { copying, setCopying } = useCopying();
  const find = (key: string) => api.text.find(`recoveryCode.${key}`);
  const copy = async () => {
    const isCopied = await copyText(made.recoveryCode);
    setCopying(isCopied ? 'copied' : 'refused');
    if (isCopied) api.announce('recoveryCode.copied');
  };
  return (
    <div className="planet-code-buttons">
      <button type="button" className="planet-button" onClick={() => void copy()}>
        <Icon name={copying === 'copied' ? 'check' : 'copy'} />
        {find(copying === 'copied' ? 'copied' : 'copy')}
      </button>
      <button
        type="button"
        className="planet-button"
        onClick={() => {
          saveCode(api, made);
        }}
      >
        <Icon name="download" />
        {find('save')}
      </button>
    </div>
  );
}

/** Shows a new recovery code, the only time it is ever shown, to copy or save as a file. */
export function RecoveryCodeDialog({ api, made, close }: CodeProps): ReactNode {
  const find = (key: string) => api.text.find(`recoveryCode.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{ words: find('done'), press: close }}
      ignoresEscape
    >
      <div className="planet-form">
        <p>{find('body').replace('{username}', made.username)}</p>
        <input
          type="text"
          className="planet-code"
          readOnly
          aria-label={find('label')}
          value={made.recoveryCode}
          onFocus={(event) => {
            event.target.select();
          }}
          onKeyDown={(event) => {
            // The Enter that sent the form before must not also press I saved it.
            if (event.key === 'Enter') event.preventDefault();
          }}
        />
        <CodeButtons api={api} made={made} />
        <p className="planet-note">{find('note')}</p>
      </div>
    </DialogBox>
  );
}
