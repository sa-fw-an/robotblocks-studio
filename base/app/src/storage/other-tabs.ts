/** Tells other tabs of this app which project is open here, and hears when it is open elsewhere. */
export type OtherTabs = {
  /** Call after a project opens in this tab. */
  announce(projectId: string): void;
  /** Call after the open project is saved, so a tab that shows it too can show the newest work. */
  tellSaved(projectId: string): void;
  stop(): void;
};

type TabMessage = { kind: 'opened' | 'alsoOpen' | 'saved' | 'left'; projectId: string };

// Messages come from other tabs, which may run another app version, so they are checked.
function readMessage(data: unknown): TabMessage | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  if (!('kind' in data) || !('projectId' in data)) return undefined;
  const { kind, projectId } = data;
  if (kind !== 'opened' && kind !== 'alsoOpen' && kind !== 'saved' && kind !== 'left') {
    return undefined;
  }
  return typeof projectId === 'string' ? { kind, projectId } : undefined;
}

type TabListeners = {
  /** Only the tab that opened the project second gets this; the first tab keeps working. */
  onOpenElsewhere: (projectId: string) => void;
  /** No other tab has the project open any more, or another project opened here. */
  onOpenOnlyHere: () => void;
  /** Another tab saved the project that is open here. */
  onSavedElsewhere: () => void;
};

/** Listens to the other tabs on this channel. */
export function watchOtherTabs(channelName: string, listeners: TabListeners): OtherTabs {
  const channel = new BroadcastChannel(channelName);
  let openProjectId: string | undefined;
  // A page going away can still get messages for a moment, and must not answer that it has the project open.
  let isLeaving = false;
  const tell = (kind: TabMessage['kind']) => {
    channel.postMessage({ kind, projectId: openProjectId });
  };
  channel.onmessage = (event: MessageEvent) => {
    const message = readMessage(event.data);
    if (isLeaving || message === undefined || message.projectId !== openProjectId) return;
    if (message.kind === 'opened') tell('alsoOpen');
    else if (message.kind === 'saved') listeners.onSavedElsewhere();
    else if (message.kind === 'left') {
      listeners.onOpenOnlyHere();
      // A third tab may have it open too, and answers this.
      tell('opened');
    } else listeners.onOpenElsewhere(message.projectId);
  };
  const tellLeft = () => {
    tell('left');
  };
  const leave = () => {
    isLeaving = true;
    tellLeft();
  };
  const comeBack = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    isLeaving = false;
    tell('opened');
  };
  window.addEventListener('pagehide', leave);
  // Back can show a page that was left as it was, without starting it again.
  window.addEventListener('pageshow', comeBack);
  return {
    announce(projectId) {
      if (openProjectId !== projectId) {
        tellLeft();
        listeners.onOpenOnlyHere();
      }
      openProjectId = projectId;
      tell('opened');
    },
    tellSaved(projectId) {
      channel.postMessage({ kind: 'saved', projectId });
    },
    stop() {
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', comeBack);
      channel.close();
    },
  };
}
