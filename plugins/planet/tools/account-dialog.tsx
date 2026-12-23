import type { ReactNode } from 'react';
import { DialogBox, Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { Dialog } from './planet-dialogs';
import type { Planet } from './use-planet';

type AccountProps = { planet: Planet; ask: (dialog: Dialog | null) => void };

type AccountRow = { words: string; icon: IconName; act: () => void; isDanger?: boolean };

function rowsOf({ planet, ask }: AccountProps): AccountRow[] {
  const find = (key: string) => planet.api.text.find(`account.${key}`);
  return [
    {
      words: planet.api.text.find('screens.mine'),
      icon: 'folder',
      act: () => {
        ask(null);
        planet.hush();
        planet.state.show('mine');
      },
    },
    {
      words: find('changePassword'),
      icon: 'settings',
      act: () => {
        ask({ kind: 'changePassword' });
      },
    },
    {
      words: find('signOut'),
      icon: 'popOut',
      act: () => {
        ask(null);
        planet.signOut();
      },
    },
    {
      words: find('delete'),
      icon: 'trash',
      isDanger: true,
      act: () => {
        ask({ kind: 'deleteAccount' });
      },
    },
  ];
}

/** Your account: who is signed in, the way to My projects, a new password, signing out and deleting the account. */
export function AccountDialog({ planet, ask }: AccountProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`account.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find('yours')}
      confirm={{
        words: planet.api.text.find('tutorial.close'),
        press: () => {
          ask(null);
        },
      }}
    >
      <p className="planet-account-name">
        {find('signedInAs').replace('{username}', planet.memory.account?.username ?? '')}
      </p>
      <div className="planet-account-rows">
        {rowsOf({ planet, ask }).map((row) => (
          <button
            key={row.words}
            type="button"
            className={row.isDanger === true ? 'is-danger' : undefined}
            onClick={row.act}
          >
            <Icon name={row.icon} />
            {row.words}
          </button>
        ))}
      </div>
    </DialogBox>
  );
}
