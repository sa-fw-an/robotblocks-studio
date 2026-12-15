import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { PutAsk } from './use-put-program';

/** Asks whether the AI's program replaces the project's blocks or goes beside them. Escape cancels. */
export function PutQuestion({ api, question }: { api: PluginApi; question: PutAsk }): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <DialogBox
      role="dialog"
      title={find('put.title')}
      confirm={{
        words: find('put.replace'),
        press: () => {
          question.answer('replace');
        },
      }}
      other={{
        words: find('put.add'),
        press: () => {
          question.answer('add');
        },
      }}
      cancel={{
        words: find('put.cancel'),
        press: () => {
          question.answer(undefined);
        },
      }}
    >
      <p>{find('put.words')}</p>
    </DialogBox>
  );
}
