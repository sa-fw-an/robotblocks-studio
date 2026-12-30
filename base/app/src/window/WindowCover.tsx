import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { FailureBoundary } from './FailureBoundary';

// The window's root element, where covers are drawn. Null until the window is on the page.
const WindowRootContext = createContext<HTMLElement | null>(null);

type WindowRootProps = HTMLAttributes<HTMLDivElement> & {
  // The element around all the window's own parts, which is `inert` while something covers them.
  partsRef?: RefObject<HTMLDivElement | null>;
};

/** The window's root: its own parts, then Settings or a dialog that covers them. */
export function WindowRoot({ partsRef, children, ...attributes }: WindowRootProps): ReactNode {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  return (
    <WindowRootContext value={root}>
      <div ref={setRoot} className="rbs-window" {...attributes}>
        <div ref={partsRef} className="rbs-window-parts">
          {children}
        </div>
      </div>
    </WindowRootContext>
  );
}

type CoverProps = { close: () => void; children: ReactNode };

// `inert` takes away presses, scrolling and Tab from what is behind. The window's shortcuts read it too (use-window-keys.ts).
// A layout effect, because it ends before useFocusReturn gives the focus back, and an inert button can't take it.
function useBlockBehind(cover: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    // The window's own parts, or the cover this one opened from.
    const behind = cover.current?.previousElementSibling;
    if (!(behind instanceof HTMLElement)) return;
    behind.inert = true;
    return () => {
      behind.inert = false;
    };
  }, [cover]);
}

// A press on the dim, or a button that greys out while focused, drops the focus to the page. Escape still closes then.
function useEscapeWhenFocusIsLost(cover: RefObject<HTMLElement | null>, close: () => void): void {
  useEffect(() => {
    function closeIfLost(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.activeElement !== document.body) return;
      if (cover.current?.inert === true) return;
      event.preventDefault();
      close();
    }
    document.addEventListener('keydown', closeIfLost);
    return () => {
      document.removeEventListener('keydown', closeIfLost);
    };
  }, [cover, close]);
}

// The window behind is fine, so the broken cover goes, and the window's error notice says that something went wrong.
function CloseFailed({ close, error }: { close: () => void; error: unknown }): ReactNode {
  useEffect(() => {
    window.reportError(error);
    close();
  }, [close, error]);
  return null;
}

function CoverLayer({ close, children }: CoverProps): ReactNode {
  const cover = useRef<HTMLDivElement>(null);
  useBlockBehind(cover);
  useEscapeWhenFocusIsLost(cover, close);
  return (
    <div ref={cover} className="rbs-cover">
      <FailureBoundary fallback={(_tryAgain, error) => <CloseFailed close={close} error={error} />}>
        {children}
      </FailureBoundary>
    </div>
  );
}

/** Draws Settings or a dialog over the window, and blocks everything behind it until it closes. */
export function WindowCover(props: CoverProps): ReactNode {
  const root = useContext(WindowRootContext);
  if (root === null) return null;
  return createPortal(<CoverLayer {...props} />, root);
}
