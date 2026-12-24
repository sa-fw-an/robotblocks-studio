/** Tells other tabs of this app which project is open here, and hears when it is open elsewhere. */
export type OtherTabs = {
  /** Call after a project opens in this tab. */
  announce(projectId: string): void;
  /** Call after the open project is saved, so a tab that shows it too can show the newest work. */
  tellSaved(projectId: string): void;
  stop(): void;
};

type TabMessage = { kind: 'opened' | 'alsoOpen' | 'saved'; projectId: string };

// Messages come from other tabs, which may run another app version, so they are checked.
function readMessage(data: unknown): TabMessage | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  if (!('kind' in data) || !('projectId' in data)) return undefined;
  const { kind, projectId } = data;
  if (kind !== 'opened' && kind !== 'alsoOpen' && kind !== 'saved') return undefined;
  return typeof projectId === 'string' ? { kind, projectId } : undefined;
}

type TabListeners = {
  /** Only the tab that opened the project second gets this; the first tab keeps working. */
  onOpenElsewhere: (projectId: string) => void;
  /** Another tab saved the project that is open here. */
  onSavedElsewhere: () => void;
};

/** Listens to the other tabs on this channel. */
export function watchOtherTabs(channelName: string, listeners: TabListeners): OtherTabs {
  const channel = new BroadcastChannel(channelName);
  let openProjectId: string | undefined;
  channel.onmessage = (event: MessageEvent) => {
    const message = readMessage(event.data);
    if (message === undefined || message.projectId !== openProjectId) return;
    if (message.kind === 'opened')
      channel.postMessage({ kind: 'alsoOpen', projectId: message.projectId });
    else if (message.kind === 'saved') listeners.onSavedElsewhere();
    else listeners.onOpenElsewhere(message.projectId);
  };
  return {
    announce(projectId) {
      openProjectId = projectId;
      channel.postMessage({ kind: 'opened', projectId });
    },
    tellSaved(projectId) {
      channel.postMessage({ kind: 'saved', projectId });
    },
    stop() {
      channel.close();
    },
  };
}
