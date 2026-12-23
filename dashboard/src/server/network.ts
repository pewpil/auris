/**
 * Local-network client address classification for the dashboard's
 * local-network-only rule.
 *
 * The dashboard must only be reachable from the same local network: loopback,
 * private (RFC 1918), link-local, and IPv6 unique-local addresses. This module
 * holds the pure decision so the middleware that enforces it stays thin and
 * the rule is unit-testable.
 */

/** An IPv4 address as four decimal octets, or undefined when malformed. */
function parseIpv4(address: string): readonly [number, number, number, number] | undefined {
  const parts: string[] = address.split(".");

  if (parts.length !== 4) {
    return undefined;
  }

  const octets: number[] = [];

  for (const part of parts) {
    // Reject empty, signed, or whitespace-padded segments and leading zeros
    // beyond a single "0".
    if (!/^(0|[1-9]\d{0,2})$/.test(part)) {
      return undefined;
    }

    const value: number = Number(part);

    if (value > 255) {
      return undefined;
    }

    octets.push(value);
  }

  const [a, b, c, d] = octets;

  if (a === undefined || b === undefined || c === undefined || d === undefined) {
    return undefined;
  }

  return [a, b, c, d];
}

/** Loopback, private (RFC 1918), and link-local IPv4 ranges. */
function isLocalIpv4(address: string): boolean {
  const parsed = parseIpv4(address);

  if (!parsed) {
    return false;
  }

  const [a, b] = parsed;

  if (a === 127) {
    return true; // 127.0.0.0/8 loopback
  }

  if (a === 10) {
    return true; // 10.0.0.0/8 private
  }

  if (a === 172 && b >= 16 && b <= 31) {
    return true; // 172.16.0.0/12 private
  }

  if (a === 192 && b === 168) {
    return true; // 192.168.0.0/16 private
  }

  if (a === 169 && b === 254) {
    return true; // 169.254.0.0/16 link-local
  }

  return false;
}

/** The numeric value of an IPv6 address's first hextet, or undefined. */
function firstHextet(address: string): number | undefined {
  const head: string | undefined = address.split(":")[0];

  if (head === undefined || !/^[0-9a-f]{1,4}$/.test(head)) {
    return undefined;
  }

  return Number.parseInt(head, 16);
}

/**
 * Classifies a socket remote address as local-network or not.
 *
 * Accepts IPv4, IPv6, and IPv4-mapped IPv6 (`::ffff:a.b.c.d`) forms, with or
 * without an IPv6 zone suffix. `undefined` (no address available) is not
 * local.
 */
export function isLocalNetworkAddress(address: string | undefined): boolean {
  if (!address) {
    return false;
  }

  // Strip an IPv6 zone id ("fe80::1%eth0") and normalize case.
  const withoutZone: string = address.split("%")[0] ?? "";
  const normalized: string = withoutZone.trim().toLowerCase();

  if (!normalized) {
    return false;
  }

  // IPv4-mapped IPv6: classify the embedded IPv4 address.
  const mappedPrefix: string = "::ffff:";

  if (normalized.startsWith(mappedPrefix)) {
    return isLocalIpv4(normalized.slice(mappedPrefix.length));
  }

  if (normalized === "::1") {
    return true; // IPv6 loopback
  }

  if (isLocalIpv4(normalized)) {
    return true;
  }

  const head: number | undefined = firstHextet(normalized);

  if (head === undefined) {
    return false;
  }

  if ((head & 0xfe00) === 0xfc00) {
    return true; // fc00::/7 unique-local
  }

  if ((head & 0xffc0) === 0xfe80) {
    return true; // fe80::/10 link-local
  }

  return false;
}
