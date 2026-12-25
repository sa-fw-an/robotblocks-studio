import type { PluginApi } from '@rbs/plugin-api';
import type { ReactNode } from 'react';
import type { BarRange } from '../cut-song';
import type { Summary } from '../summary';

// The bars in words, like `3 to 4, 7`.
function barWords(api: PluginApi, ranges: readonly BarRange[]): string {
  const range = api.text.find('barRange');
  return ranges
    .map(({ first, last }) =>
      first === last
        ? String(first)
        : range.replace('{first}', String(first)).replace('{last}', String(last)),
    )
    .join(api.text.find('listSeparator'));
}

/** The one line that says how it went: how many notes were played, or that the person tried or listened. */
export function resultWords(
  api: PluginApi,
  { noteCount, playedCount, isWhole, hasPresses }: Summary,
): string {
  if (playedCount === 0) return api.text.find(hasPresses ? 'summary.tried' : 'summary.listened');
  if (isWhole && playedCount === noteCount) return api.text.find('summary.all');
  return api.text
    .find('summary.played')
    .replace('{played}', String(playedCount))
    .replace('{count}', String(noteCount));
}

type SummaryProps = {
  api: PluginApi;
  summary: Summary;
  // Whether only some bars were played, so the whole song is worth a button.
  isCut: boolean;
  practiseBars: (ranges: BarRange[]) => void;
  playWhole: () => void;
};

function SummaryButtons({ api, summary, isCut, practiseBars, playWhole }: SummaryProps): ReactNode {
  const { barsAgain } = summary;
  if (barsAgain.length === 0 && !isCut) return null;
  return (
    <div className="rbs-tool-row">
      {barsAgain.length > 0 && (
        <button
          type="button"
          onClick={() => {
            practiseBars(barsAgain);
          }}
        >
          {api.text.find('practiseBars')}
        </button>
      )}
      {isCut && (
        <button type="button" onClick={playWhole}>
          {api.text.find('playWhole')}
        </button>
      )}
    </div>
  );
}

/** How a go went, calmly: what was played, a hint about the beat, and the bars to play again with a button that plays just those. */
export function SummaryCard(props: SummaryProps): ReactNode {
  const { api, summary } = props;
  const { onBeatCount, playedCount, leaning, barsAgain } = summary;
  const find = (key: string) => api.text.find(key);
  return (
    <section className="rbs-tool-card play-along-summary" aria-labelledby="play-along-summary">
      <h3 id="play-along-summary">{resultWords(api, summary)}</h3>
      {playedCount === 0 && <p>{find('summary.tryKeys')}</p>}
      {onBeatCount > 0 && <p>{find('summary.onBeat').replace('{count}', String(onBeatCount))}</p>}
      {leaning !== undefined && <p>{find(`summary.${leaning}`)}</p>}
      {barsAgain.length > 0 && (
        <p>{find('summary.again').replace('{bars}', barWords(api, barsAgain))}</p>
      )}
      <SummaryButtons {...props} />
    </section>
  );
}
