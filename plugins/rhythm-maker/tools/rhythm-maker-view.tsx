import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import '../rhythm-maker.css';
import { ModeBar } from './mode-bar';
import { RulerCircle } from './ruler-circle';
import { RulerRow } from './ruler-row';
import { useRhythmMaker } from './use-rhythm-maker';

type Words = (key: string, values?: Record<string, string | number>) => string;

/** Finds the tool's words, putting values into marks like `{drum}` (09 §9.4). */
function makeWords(api: PluginApi): Words {
  return (key, values = {}) =>
    api.text.find(`tool.${key}`).replace(/\{(\w+)\}/g, (mark, name: string) => {
      const value = values[name];
      return value === undefined ? mark : String(value);
    });
}

type Maker = ReturnType<typeof useRhythmMaker>;

type ToolbarProps = {
  words: Words;
  maker: Maker;
  isCircle: boolean;
  onCircle: (isCircle: boolean) => void;
};

function Toolbar({ words, maker, isCircle, onCircle }: ToolbarProps): ReactNode {
  const { rulers, preview } = maker;
  return (
    <div className="rbs-tool-row">
      <button type="button" aria-pressed={preview.isPlaying} onClick={maker.playAll}>
        {words(preview.isPlaying ? 'stop' : 'playAll')}
      </button>
      <button type="button" className="rbs-tool-main" onClick={rulers.saveRhythms}>
        {words('saveRhythms')}
      </button>
      <button type="button" onClick={rulers.saveDrumMachine}>
        {words('saveDrumMachine')}
      </button>
      <button type="button" disabled={!rulers.canUndo} onClick={rulers.undo}>
        {words('undo')}
      </button>
      <button type="button" onClick={rulers.clear}>
        {words('clear')}
      </button>
      <button
        type="button"
        aria-pressed={isCircle}
        onClick={() => {
          onCircle(!isCircle);
        }}
      >
        {words('circleView')}
      </button>
    </div>
  );
}

function RulerList({ words, maker }: { words: Words; maker: Maker }): ReactNode {
  return (
    <ul className="rhythm-maker-rulers rbs-tool-box" aria-label={words('rulers')}>
      {maker.rulers.rulers.map((ruler, index) => (
        <RulerRow
          key={index}
          ruler={ruler}
          index={index}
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
  // v3's circular view: the same rulers as rings, pressed the same way.
  const [isCircle, setIsCircle] = useState(false);
  return (
    <div className="rhythm-maker rbs-tool-stack">
      <Toolbar words={words} maker={maker} isCircle={isCircle} onCircle={setIsCircle} />
      <ModeBar
        words={words}
        mode={maker.mode}
        parts={maker.parts}
        onMode={maker.setMode}
        onParts={maker.setParts}
      />
      {maker.tapping.tapping?.isListening === true && (
        <p className="rhythm-maker-tap-now" role="status">
          {words('tapNow')}
        </p>
      )}
      {isCircle ? (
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
  );
}
