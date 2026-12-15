import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { IconButton, useFocusReturn } from '@rbs/plugin-api';
import { trapTab } from './trap-tab';

type SheetProps = {
  title: string;
  // Words under the title, like the project's name.
  subtitle?: string;
  closeLabel: string;
  close: () => void;
  // A big card in the middle, or a tall panel at the window's end, like Time travel.
  place: 'middle' | 'end';
  children: ReactNode;
};

// Escape closes this sheet only: not the Planet page under it, and not the program.
function closeOnEscape(event: KeyboardEvent<HTMLElement>, close: () => void): void {
  trapTab(event);
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

// A press on the dim around the panel closes it, like Escape.
function closeOnPressAround(event: PointerEvent<HTMLElement>, close: () => void): void {
  if (event.target === event.currentTarget) close();
}

type HeaderProps = { title: string; subtitle?: string; titleId: string; children: ReactNode };

function SheetHeader({ title, subtitle, titleId, children }: HeaderProps): ReactNode {
  return (
    <header className="planet-sheet-header">
      <div>
        <h2 id={titleId}>{title}</h2>
        {subtitle !== undefined && <p>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

/** A panel over the Planet page, on a soft dim. It takes the focus as it opens, keeps Tab inside, and Escape closes it. */
export function Sheet(props: SheetProps): ReactNode {
  const { title, subtitle, closeLabel, close } = props;
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  useFocusReturn();
  useEffect(() => {
    panel.current?.focus();
  }, []);
  return (
    <div
      className="planet-sheet-layer"
      data-place={props.place}
      onPointerDown={(event) => {
        closeOnPressAround(event, close);
      }}
    >
      <section
        ref={panel}
        className="planet-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => {
          closeOnEscape(event, close);
        }}
      >
        <SheetHeader title={title} subtitle={subtitle} titleId={titleId}>
          <IconButton icon="close" label={closeLabel} onClick={close} />
        </SheetHeader>
        {props.children}
      </section>
    </div>
  );
}
