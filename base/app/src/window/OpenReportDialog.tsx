import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { describeOpenReport } from './open-report';
import type { OpenReport, ReportedProblem } from './open-report';
import { fillWords } from './language-files';

/** Plugins the opened project uses that are off but can be turned on, offered with the report (03 §11.4). */
export type PluginOffer = { names: string; turnOn: () => void; dismiss: () => void };

type OpenReportDialogProps = {
  report: OpenReport;
  offer: PluginOffer | undefined;
  findText: FindText;
  pluginTitle: (plugin: string) => string;
  announcer: Pick<Announcer, 'announce'>;
};

// A new language redraws the words but must not say them again.
function useHeardOnce(
  problems: readonly ReportedProblem[],
  lines: string[],
  announcer: Pick<Announcer, 'announce'>,
) {
  const heardProblems = useRef<readonly ReportedProblem[]>([]);
  useEffect(() => {
    if (lines.length === 0 || heardProblems.current === problems) return;
    heardProblems.current = problems;
    announcer.announce(lines.join(' '));
  }, [problems, lines, announcer]);
}

function ReportList({ lines }: { lines: string[] }): ReactNode {
  if (lines.length === 0) return null;
  return (
    <ul>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

type OfferDialogProps = {
  offer: PluginOffer;
  lines: string[];
  findText: FindText;
  close: () => void;
};

// "This project uses Camera. Turn on now?", with the report under it, so opening shows one dialog, not two.
function OfferDialog({ offer, lines, findText, close }: OfferDialogProps): ReactNode {
  return (
    <DialogBox
      role="alertdialog"
      title={findText('plugins.turnOnTitle')}
      confirm={{
        words: findText('plugins.turnOn'),
        press: () => {
          offer.turnOn();
          close();
        },
      }}
      cancel={{
        words: findText('plugins.notNow'),
        press: () => {
          offer.dismiss();
          close();
        },
      }}
    >
      <p>{fillWords(findText('plugins.offer'), { names: offer.names })}</p>
      <ReportList lines={lines} />
    </DialogBox>
  );
}

/** What the open check found, and any plugins to turn on, in one dialog until it is answered (05 §6, 09 §10). */
export function OpenReportDialog(props: OpenReportDialogProps): ReactNode {
  const { report, offer, findText } = props;
  const problems = useSyncExternalStore(report.subscribe, report.read);
  const lines = describeOpenReport(problems, findText, props.pluginTitle);
  useHeardOnce(problems, lines, props.announcer);
  const close = () => {
    report.show([]);
  };
  if (offer !== undefined) {
    return <OfferDialog offer={offer} lines={lines} findText={findText} close={close} />;
  }
  if (lines.length === 0) return null;
  return (
    <DialogBox
      role="alertdialog"
      title={findText('window.openReport.label')}
      confirm={{ words: findText('window.openReport.close'), press: close }}
    >
      <ReportList lines={lines} />
    </DialogBox>
  );
}
