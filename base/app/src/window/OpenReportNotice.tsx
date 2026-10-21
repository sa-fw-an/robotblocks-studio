import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { describeOpenReport } from './open-report';
import type { OpenReport, ReportedProblem } from './open-report';

type OpenReportNoticeProps = {
  report: OpenReport;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
};

/** What the open check fixed or couldn't use, in plain words, until closed. Heard once, politely (05 §6, 09 §10). */
export function OpenReportNotice({
  report,
  findText,
  announcer,
}: OpenReportNoticeProps): ReactNode {
  const problems = useSyncExternalStore(report.subscribe, report.read);
  const lines = useMemo(() => describeOpenReport(problems, findText), [problems, findText]);
  // A new language redraws the words but must not say them again.
  const heardProblems = useRef<readonly ReportedProblem[]>([]);
  useEffect(() => {
    if (lines.length === 0 || heardProblems.current === problems) return;
    heardProblems.current = problems;
    announcer.announce(lines.join(' '));
  }, [problems, lines, announcer]);
  if (lines.length === 0) return null;
  return (
    <section className="rbs-notice" aria-label={findText('window.openReport.label')}>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          report.show([]);
        }}
      >
        {findText('window.openReport.close')}
      </button>
    </section>
  );
}
