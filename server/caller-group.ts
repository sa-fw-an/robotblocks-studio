import { isIPv6 } from 'node:net';

// An IPv6 address has 8 groups of 4 hex digits.
const IPV6_GROUPS = 8;
/** How many first bits of an IPv6 address name one caller. Many homes get a whole /56: 256 networks to call from. */
export const IPV6_CALLER_BITS = 56;
// Those bits are the first 3 groups, and the first 2 digits of the fourth.
const WHOLE_GROUPS = 3;
// An IPv4 caller on an IPv6 socket shows as ::ffff:1.2.3.4, or as ::ffff:102:304: these 6 groups, then its own address.
const IPV4_ON_IPV6 = [0, 0, 0, 0, 0, 0xffff];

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

// The IPv4 address inside an IPv6 one, or undefined when it holds none.
function ipv4In(groups: readonly string[]): string | undefined {
  if (!IPV4_ON_IPV6.every((group, place) => Number.parseInt(groups[place] ?? '', 16) === group))
    return undefined;
  const ending = groups.slice(IPV4_ON_IPV6.length);
  if (ending.length === 1) return ending[0];
  return ending
    .map((group) => Number.parseInt(group, 16))
    .flatMap((group) => [group >> 8, group & 0xff])
    .join('.');
}

/** The group a caller's address counts in, for rate limits and reports: an IPv6 address by its /56, so
 * a change of address inside one home still counts once, and any other address as itself. */
export function callerGroup(callerAddress: string): string {
  // A zone, like `%eth0`, names a network card on this computer, not the caller.
  const address = (callerAddress.split('%')[0] ?? '').toLowerCase();
  if (!address.includes(':')) return callerAddress;
  const groups = ipv6Groups(address);
  if (groups === undefined) return callerAddress;
  const ipv4 = isIPv6(address) ? ipv4In(groups) : undefined;
  if (ipv4 !== undefined) return ipv4;
  const fourth = `${(groups[WHOLE_GROUPS] ?? '').padStart(4, '0').slice(0, 2)}00`;
  const network = [...groups.slice(0, WHOLE_GROUPS), fourth];
  const short = network.map((group) => group.replace(/^0+(?=.)/, ''));
  return `${short.join(':')}::/${String(IPV6_CALLER_BITS)}`;
}
