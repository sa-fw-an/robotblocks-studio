// An IPv6 address has 8 groups; the first 4 name the network, which one home or phone often holds whole.
const IPV6_GROUPS = 8;
const NETWORK_GROUPS = 4;
// An IPv4 caller on an IPv6 socket shows as ::ffff:1.2.3.4.
const IPV4_ON_IPV6 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

// The groups of an IPv6 address, with `::` filled in with zero groups. An IPv4 ending counts as two groups.
function ipv6Groups(address: string): string[] | undefined {
  const halves = address.split('::');
  if (halves.length > 2) return undefined;
  const [head = '', tail = ''] = halves;
  const headGroups = head === '' ? [] : head.split(':');
  const tailGroups = tail === '' ? [] : tail.split(':');
  const counted = [...headGroups, ...tailGroups].length + (address.includes('.') ? 1 : 0);
  if (halves.length === 1) return counted === IPV6_GROUPS ? headGroups : undefined;
  const zeros = Array.from({ length: IPV6_GROUPS - counted }, () => '0');
  return [...headGroups, ...zeros, ...tailGroups];
}

/** The group a caller's address counts in, for rate limits and reports: an IPv6 address by its /64, so
 * a change of address inside one network still counts once, and any other address as itself. */
export function callerGroup(callerAddress: string): string {
  const ipv4 = IPV4_ON_IPV6.exec(callerAddress)?.[1];
  if (ipv4 !== undefined) return ipv4;
  // A zone, like `%eth0`, names a network card on this computer, not the caller.
  const address = (callerAddress.split('%')[0] ?? '').toLowerCase();
  if (!address.includes(':')) return callerAddress;
  const groups = ipv6Groups(address);
  if (groups === undefined) return callerAddress;
  const network = groups.slice(0, NETWORK_GROUPS).map((group) => group.replace(/^0+(?=.)/, ''));
  return `${network.join(':')}::/64`;
}
