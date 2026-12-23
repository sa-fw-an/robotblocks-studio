// The name in the page's address that holds a room's code, like `?room=k3v…`.
const LINK_NAME = 'room';
// The codes the server makes, so nothing else from an address reaches it.
const ROOM_CODE = /^[\w-]{16,64}$/;

/** The room a page address asks to join; undefined without one. */
export function readRoomLink(search: string): string | undefined {
  const room = new URLSearchParams(search).get(LINK_NAME) ?? '';
  return ROOM_CODE.test(room) ? room : undefined;
}

/** The link that joins a room in this app. */
export function linkToRoom(room: string): string {
  const address = new URL('./', location.href);
  address.searchParams.set(LINK_NAME, room);
  return address.href;
}

/** Takes the room out of the address bar, so a reload doesn't join it a second time. */
export function forgetRoomLink(): void {
  const address = new URL(location.href);
  address.searchParams.delete(LINK_NAME);
  history.replaceState(history.state, '', address);
}
