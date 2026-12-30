import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { Icon } from '@rbs/plugin-api';
import type { HelpPageDefinition, HelpPagePart, TemplateBlock } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { ExampleStack, isStackShown, useStackLayout } from './block-example';
import { GuideWords, linesOf } from './guide-words';
import { PaletteFrame, stackWords } from './palette-blocks';

type PartProps = {
  editor: BlockEditor;
  part: HelpPagePart;
  // The Guide closes, and a phone shows its blocks, once an example is taken out.
  showBlocks: () => void;
};

// A stack the palettes don't show now is only a picture, with a line on how to get its blocks.
function HiddenStack({ editor, stack }: { editor: BlockEditor; stack: TemplateBlock }): ReactNode {
  const layout = useStackLayout(editor, stack);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  return (
    <div className="rbs-guide-hidden-stack">
      {layout !== undefined && (
        <span role="img" aria-label={stackWords(layout)}>
          <PaletteFrame layout={layout} scale={scale} />
        </span>
      )}
      <p>
        <GuideWords
          findText={editor.findText}
          words={editor.findText('window.guide.blocksHidden')}
        />
      </p>
    </div>
  );
}

function PartWords({ editor, part }: Pick<PartProps, 'editor' | 'part'>): ReactNode {
  const { findText } = editor;
  const lines = linesOf(findText, part.words);
  if (part.isSteps !== true) {
    return lines.map((line) => (
      <p key={line}>
        <GuideWords findText={findText} words={line} />
      </p>
    ));
  }
  return (
    <ol>
      {lines.map((line) => (
        <li key={line}>
          <GuideWords findText={findText} words={line} />
        </li>
      ))}
    </ol>
  );
}

function Part({ editor, part, showBlocks }: PartProps): ReactNode {
  const { example } = part;
  const title = editor.findText(`${part.words}.title`);
  return (
    <section>
      <h4>{title}</h4>
      <PartWords editor={editor} part={part} />
      {example !== undefined && isStackShown(editor, example) && (
        <ExampleStack editor={editor} example={example} name={title} onTakenOut={showBlocks} />
      )}
      {example !== undefined && !isStackShown(editor, example) && (
        <HiddenStack editor={editor} stack={example} />
      )}
    </section>
  );
}

type TurnButtonProps = {
  editor: BlockEditor;
  kind: 'previous' | 'next';
  // The page to turn to. Undefined at the first or the last page, and then there is no button.
  page: HelpPageDefinition | undefined;
  open: (page: HelpPageDefinition) => void;
};

function TurnButton({ editor, kind, page, open }: TurnButtonProps): ReactNode {
  if (page === undefined) return null;
  return (
    <button
      type="button"
      className={`rbs-guide-turn rbs-guide-${kind}`}
      onClick={() => {
        open(page);
      }}
    >
      <span className="rbs-guide-turn-kind">{editor.findText(`window.guide.${kind}`)}</span>
      <span>{editor.findText(`${page.words}.title`)}</span>
    </button>
  );
}

type GuidePageProps = {
  editor: BlockEditor;
  page: HelpPageDefinition;
  previous: HelpPageDefinition | undefined;
  next: HelpPageDefinition | undefined;
  open: (page: HelpPageDefinition) => void;
  backToList: () => void;
  showBlocks: () => void;
};

/** One page of the Guide, with the way back to the list on top and the pages before and after at its end. */
export function GuidePage(props: GuidePageProps): ReactNode {
  const { editor, page, open } = props;
  const { findText } = editor;
  const title = useRef<HTMLHeadingElement>(null);
  // A turned page starts at its top, and a screen reader starts to read there.
  useEffect(() => {
    title.current?.focus();
    title.current?.closest('.rbs-dialog-body')?.scrollTo({ top: 0 });
  }, [page]);
  return (
    <article className="rbs-guide-page">
      <button type="button" className="rbs-guide-back" onClick={props.backToList}>
        <Icon name="previous" />
        {findText('window.guide.allPages')}
      </button>
      <h3 ref={title} tabIndex={-1}>
        {findText(`${page.words}.title`)}
      </h3>
      <p className="rbs-guide-about">{findText(`${page.words}.about`)}</p>
      {page.parts.map((part) => (
        <Part key={part.words} editor={editor} part={part} showBlocks={props.showBlocks} />
      ))}
      <nav className="rbs-guide-turns" aria-label={findText('window.guide.title')}>
        <TurnButton editor={editor} kind="previous" page={props.previous} open={open} />
        <TurnButton editor={editor} kind="next" page={props.next} open={open} />
      </nav>
    </article>
  );
}
