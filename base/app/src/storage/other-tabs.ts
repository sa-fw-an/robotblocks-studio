/** Tells other tabs of this app which project is open here, and hears when it is open elsewhere (10 §7.2). */
export type OtherTabs = {
  /** Call after a project opens in this tab. */
  announce(projectId: string): void;
  stop(): void;
};

type TabMessage = { kind: 'opened' | 'alsoOpen'; projectId: string };

// Messages come from other tabs, which may run another app version, so they are checked (13 §3.3).
function readMessage(data: unknown): TabMessage | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  if (!('kind' in data) || !('projectId' in data)) return undefined;
  const { kind, projectId } = data;
  if (kind !== 'opened' && kind !== 'alsoOpen') return undefined;
  return typeof projectId === 'string' ? { kind, projectId } : undefined;
}

/** Only the tab that opened the project second gets `onOpenElsewhere`; the first tab keeps working (10 §15). */
export function watchOtherTabs(
  channelName: string,
  onOpenElsewhere: (projectId: string) => void,
): OtherTabs {
  const channel = new BroadcastChannel(channelName);
  let openProjectId: string | undefined;
  channel.onmessage = (event: MessageEvent) => {
    const message = readMessage(event.data);
    if (message === undefined || message.projectId !== openProjectId) return;
    if (message.kind === 'opened')
      channel.postMessage({ kind: 'alsoOpen', projectId: message.projectId });
    else onOpenElsewhere(message.projectId);
  };
  return {
    announce(projectId) {
      openProjectId = projectId;
      channel.postMessage({ kind: 'opened', projectId });
    },
    stop() {
      channel.close();
    },
  };
}
