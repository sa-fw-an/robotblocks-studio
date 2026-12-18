import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import '../rhythm-maker.css';
import { ModeBar } from './mode-bar';
import type { View } from './mode-bar';
import { rhythmMakerActions, rhythmMakerStatus } from './rhythm-maker-actions';
import { RulerCircle } from './ruler-circle';
import { RulerRow, rulerLength } from './ruler-row';
import type { Words } from './ruler-row';
import { useRhythmMaker } from './use-rhythm-maker';

/** Finds the tool's words, putting values into marks like `{drum}`. */
function makeWords(api: PluginApi): Words {
  return (key, values = {}) =>
    api.text.find(`tool.${key}`).replace(/\{(\w+)\}/g, (mark, name: string) => {
      const value = values[name];
      return value === undefined ? mark : String(value);
    });
}

type Maker = ReturnType<typeof useRhythmMaker>;

// Each ruler is as long as its share of the longest one, so the rulers line up in time at any width.
function longestLength(maker: Maker): number {
  return Math.max(...maker.rulers.rulers.map(rulerLength));
}

function RulerList({ words, maker }: { words: Words; maker: Maker }): ReactNode {
  const longest = longestLength(maker);
  return (
    <ul className="rhythm-maker-rulers" aria-label={words('rulers')}>
      {maker.rulers.rulers.map((ruler, index) => (
        <RulerRow
          key={index}
          ruler={ruler}
          index={index}
          share={rulerLength(ruler) / longest}
          litPiece={maker.preview.lit.get(index)}
          tapping={maker.tapping.tapping}
          words={words}
          onPlay={() => {
            maker.playRuler(index, ruler);
          }}
          onPiece={(piece) => {
            maker.pressPiece(index, ruler, piece);
          }}
        />
      ))}
    </ul>
  );
}

/** The Rhythm Maker: drum rulers you split, join, silence or tap into rhythms, hear, and save as blocks. */
export function RhythmMakerView({ api, toolWindow }: ToolProps): ReactNode {
  const words = makeWords(api);
  const maker = useRhythmMaker(api, toolWindow);
  const [view, setView] = useState<View>('rows');
  return (
    <div className="rhythm-maker rbs-tool-recipe">
      <ToolActions {...rhythmMakerActions(words, maker)} />
      <div className="rbs-tool-recipe-body rhythm-maker-body">
        <ModeBar
          words={words}
          mode={maker.mode}
          parts={maker.parts}
          view={view}
          onMode={maker.setMode}
          onParts={maker.setParts}
          onView={setView}
        />
        {view === 'circle' ? (
          <RulerCircle
            rulers={maker.rulers.rulers}
            lit={maker.preview.lit}
            tapping={maker.tapping.tapping}
            words={words}
            onPlay={maker.playRuler}
            onPiece={maker.pressPiece}
          />
        ) : (
          <RulerList words={words} maker={maker} />
        )}
      </div>
      <ToolStatusLine words={rhythmMakerStatus(words, maker)} />
    </div>
  );
}
