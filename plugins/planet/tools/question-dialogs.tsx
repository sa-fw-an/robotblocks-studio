import type { ReactNode } from 'react';
import { AskDialog } from './ask-dialog';
import type { Dialog } from './planet-dialogs';
import { useFormTask } from './use-form-task';
import type { Planet } from './use-planet';
import { WordsDialog } from './words-dialog';

type OpenProps = { planet: Planet; ask: (dialog: Dialog | null) => void };

/** What a question says, and the task that a yes runs. */
export type Question = {
  // The text key its words are under, and what fills the gaps in them.
  words: string;
  fill: Record<string, string>;
  task: () => Promise<string>;
  isSafe?: boolean;
  other?: () => void;
};

/** Asks for a yes, then closes and runs the task. */
export function QuestionDialog(props: OpenProps & { question: Question }): ReactNode {
  const { planet, ask } = props;
  const { task, ...asked } = props.question;
  const close = () => {
    ask(null);
  };
  const confirm = () => {
    close();
    planet.run(task);
  };
  return <AskDialog api={planet.api} {...asked} confirm={confirm} cancel={close} />;
}

type ReportProps = OpenProps & {
  words: 'reportDialog' | 'reportPlaylistDialog';
  title: string;
  report: (reason: string) => Promise<string>;
};

/** Reports a project or a playlist, with the reason typed. */
export function ReportDialog({ planet, ask, words, title, report }: ReportProps): ReactNode {
  const close = () => {
    ask(null);
  };
  const { status, send } = useFormTask(planet, close);
  return (
    <WordsDialog
      api={planet.api}
      words={words}
      title={title}
      status={status}
      confirm={(typed) => {
        send(() => report(typed));
      }}
      cancel={close}
    />
  );
}
