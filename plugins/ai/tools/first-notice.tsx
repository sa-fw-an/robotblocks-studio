import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { isNoticeClosed, rememberNoticeClosed } from '../remembered-notice';

type FirstNoticeProps = { api: PluginApi; onClosed: () => void };

/** Where the words go and what not to write, the first time Ask opens in this browser. */
export function FirstNotice({ api, onClosed }: FirstNoticeProps): ReactNode {
  const [isOpen, setIsOpen] = useState(() => !isNoticeClosed());
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    // Only now is the chat behind the notice free to take the focus.
    if (wasOpen.current && !isOpen) onClosed();
    wasOpen.current = isOpen;
  }, [isOpen, onClosed]);
  const find = (key: string) => api.text.find(`notice.${key}`);
  if (!isOpen) return null;
  const close = () => {
    rememberNoticeClosed();
    setIsOpen(false);
  };
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      closeWords={find('close')}
      confirm={{ words: find('ok'), press: close }}
    >
      <p>{find('words')}</p>
    </DialogBox>
  );
}
