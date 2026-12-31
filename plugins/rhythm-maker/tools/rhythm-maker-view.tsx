import { useState } from 'react';
import type { ReactNode } from 'react';
import { ToolActions, ToolChoices, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../../drums/services';
import '../rhythm-maker.css';
import { ModeBar } from './mode-bar';
import type { View } from './mode-bar';
import { rhythmMakerActions, rhythmMakerStatus } from './rhythm-maker-actions';
import { RulerCircle } from './ruler-circle';
import { isDrumRuler, rulerLength, soundName } from '../rulers';
import type { Ruler } from '../rulers';
import { RulerRow } from './ruler-row';
import type { Words } from './ruler-row';
import { TapPad } from './tap-pad';
import { useRhythmMaker } from './use-rhythm-maker';

/** Finds the tool's words, putting values into marks like `{drum}`. */
function makeWords(api: PluginApi): Words {
  return (key, values = {}) =>
    api.text.find(`tool.${key}`).replace(/\{(\w+)\}/g, (mark, name: string) => {
      const value = values[name];
      return value === undefined ? mark : String(value);
    });
}

// A drum is named as the drum blocks name it.
function rulerName(api: PluginApi, ruler: Ruler): string {
  if (!isDrumRuler(ruler)) return soundName(ruler);
  return api.services.get<DrumsNamesService>('drums.names').nameOf(ruler.sound);
}

type Maker = ReturnType<typeof useRhythmMaker>;
type PartProps = { words: Words; nameOf: (ruler: Ruler) => string; maker: Maker };

// Each ruler is as long as its share of the longest one, so the rulers line up in time at any width.
function longestLength(maker: Maker): number {
  return Math.max(...maker.shownRulers.map(rulerLength));
}

function RulerList({ words, nameOf, maker }: PartProps): ReactNode {
  const longest = longestLength(maker);
  return (
    <ul className="rhythm-maker-rulers" dir="ltr" aria-label={words('rulers')}>
      {maker.shownRulers.map((ruler, index) => (
        <RulerRow
          key={index}
          ruler={ruler}
          name={nameOf(ruler)}
          index={index}
          share={rulerLength(ruler) / longest}
          litPiece={maker.preview.lit.get(index)}
          dragKind={maker.mode === 'rest' || maker.mode === 'tap' ? undefined : maker.mode}
          smallestLength={maker.smallestLength}
          words={words}
          onPlay={() => {
            maker.playRuler(index, ruler);
          }}
          onPiece={(piece) => {
            maker.pressPiece(index, piece);
          }}
          onMoveEnd={(piece, steps) => {
            maker.moveEnd(index, piece, steps);
          }}
          onDragged={(dragged) => {
            maker.edit(index, () => dragged);
          }}
        />
      ))}
    </ul>
  );
}

// Tap mode: which ruler the rhythm goes into, and the pad to tap it on.
function TapPanel({ words, nameOf, maker }: PartProps): ReactNode {
  const { tapping, tap, release, finish, cancel } = maker.tapping;
  const ruler = maker.rulers.rulers[maker.tapRuler];
  return (
    <div className="rhythm-maker-tap-panel" role="group" aria-label={words('tap')}>
      <ToolChoices
        label={words('tapRuler')}
        choices={maker.rulers.rulers.map((choice, index) => ({
          value: String(index),
          label: nameOf(choice),
        }))}
        chosen={String(maker.tapRuler)}
        onChoose={(value) => {
          cancel();
          maker.setTapRuler(Number(value));
        }}
      />
      <TapPad
        words={words}
        tapping={tapping}
        onStart={maker.startTapping}
        onTap={() => {
          if (ruler !== undefined) tap(ruler);
        }}
        onRelease={release}
        onFinish={finish}
        onCancel={cancel}
      />
    </div>
  );
}

/** The Rhythm Maker: drum rulers you split, join, resize, silence or tap into rhythms, hear, and save as blocks. */
export function RhythmMakerView({ api, toolWindow }: ToolProps): ReactNode {
  const words = makeWords(api);
  const nameOf = (ruler: Ruler) => rulerName(api, ruler);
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
          smallestLength={maker.smallestLength}
          view={view}
          onMode={maker.setMode}
          onParts={maker.setParts}
          onSmallestLength={maker.setSmallestLength}
          onView={setView}
        />
        {maker.mode === 'tap' && <TapPanel words={words} nameOf={nameOf} maker={maker} />}
        {view === 'circle' ? (
          <RulerCircle
            rulers={maker.shownRulers}
            nameOf={nameOf}
            lit={maker.preview.lit}
            words={words}
            onPlay={maker.playRuler}
            onPiece={maker.pressPiece}
            onMoveEnd={maker.moveEnd}
          />
        ) : (
          <RulerList words={words} nameOf={nameOf} maker={maker} />
        )}
      </div>
      <ToolStatusLine words={rhythmMakerStatus(words, maker)} />
    </div>
  );
}
