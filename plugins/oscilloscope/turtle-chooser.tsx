import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi, ThreadId } from '@rbs/plugin-api';

const ALL = 'all';

type TurtleChooserProps = {
  api: PluginApi;
  threads: readonly ThreadId[];
  chosen: ThreadId | undefined;
  choose: (thread: ThreadId | undefined) => void;
};

/** Picks one turtle's wave, or all of them. With one turtle there is nothing to pick, so it hides. */
export function TurtleChooser({ api, threads, chosen, choose }: TurtleChooserProps): ReactNode {
  if (threads.length < 2) return null;
  const turtles = threads.map((thread) => ({
    value: String(thread),
    label: api.text.find('turtle').replace('{thread}', String(thread)),
  }));
  return (
    <Dropdown
      label={api.text.find('show')}
      options={[{ value: ALL, label: api.text.find('allTurtles') }, ...turtles]}
      value={chosen === undefined ? ALL : String(chosen)}
      onChange={(value) => {
        choose(value === ALL ? undefined : Number(value));
      }}
    />
  );
}
