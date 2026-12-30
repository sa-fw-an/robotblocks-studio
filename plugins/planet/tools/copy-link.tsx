import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { copyText, useCopying } from './copy-text';
import type { Planet } from './use-planet';

/** Copies a link to something shared, and says so on the button. When the browser refuses, the link shows, to copy by hand. */
export function CopyLink({ planet, link }: { planet: Planet; link: string }): ReactNode {
  const { copying, setCopying } = useCopying();
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  const copy = async () => {
    const isCopied = await copyText(link);
    setCopying(isCopied ? 'copied' : 'refused');
    if (isCopied) planet.api.announce('viewer.linkCopied');
  };
  return (
    <>
      <button type="button" className="planet-button" onClick={() => void copy()}>
        <Icon name={copying === 'copied' ? 'check' : 'copy'} />
        {find(copying === 'copied' ? 'linkCopied' : 'copyLink')}
      </button>
      {copying === 'refused' && (
        <label className="planet-field planet-link-field">
          {find('linkLabel')}
          <input
            type="text"
            readOnly
            dir="ltr"
            autoFocus
            value={link}
            onFocus={(event) => {
              event.target.select();
            }}
          />
        </label>
      )}
    </>
  );
}
