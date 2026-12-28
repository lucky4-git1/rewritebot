import dns from 'node:dns/promises';
import net from 'node:net';
import { config } from '../config';
import { ValidationError } from '../utils/errors';

const ALWAYS_BLOCKED_HOSTS = new Set([
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
]);

function ipv4ToInt(ip: string): number {
  return ip
    .split('.')
    .reduce((acc, octet) => ((acc << 8) + (parseInt(octet, 10) & 0xff)) >>> 0, 0);
}

function isAlwaysForbiddenIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  // 0.0.0.0/8 (this network / unspecified)
  if ((n >>> 24) === 0) return true;
  // 169.254.0.0/16 (link-local + AWS/GCP/Azure metadata 169.254.169.254)
  if ((n >>> 16) === ((169 << 8) | 254)) return true;
  // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved/broadcast)
  if ((n >>> 28) >= 14) return true;
  return false;
}

function isPrivateOrLoopbackIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  // 127.0.0.0/8 (loopback)
  if ((n >>> 24) === 127) return true;
  // 10.0.0.0/8 (RFC1918 private)
  if ((n >>> 24) === 10) return true;
  // 172.16.0.0/12 (RFC1918 private)
  if ((n >>> 20) === ((172 << 4) | 1)) return true;
  // 192.168.0.0/16 (RFC1918 private)
  if ((n >>> 16) === ((192 << 8) | 168)) return true;
  // 100.64.0.0/10 (CGNAT / shared VPC space)
  if ((n >>> 22) === ((100 << 2) | 1)) return true;
  return false;
}

function isForbiddenIp(rawIp: string, allowLoopbackAndPrivate: boolean): boolean {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();

  if (cleaned.startsWith('::ffff:') || cleaned.startsWith('0:0:0:0:0:ffff:')) {
    const mapped = cleaned.includes('0:0:0:0:0:ffff:') ? cleaned.slice(15) : cleaned.slice(7);
    if (net.isIPv4(mapped)) {
      return isForbiddenIp(mapped, allowLoopbackAndPrivate);
    }
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(mapped);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const dotted = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isForbiddenIp(dotted, allowLoopbackAndPrivate);
    }
    return true;
  }

  if (net.isIPv4(cleaned)) {
    if (isAlwaysForbiddenIpv4(cleaned)) return true;
    if (!allowLoopbackAndPrivate && isPrivateOrLoopbackIpv4(cleaned)) return true;
    return false;
  }

  if (net.isIPv6(cleaned)) {
    // :: (unspecified), fe80::/10 (link-local), ff00::/8 (multicast)
    if (cleaned === '::' || cleaned === '0:0:0:0:0:0:0:0') return true;
    if (/^fe[89ab][0-9a-f]:/i.test(cleaned)) return true;
    if (/^ff[0-9a-f]{2}:/i.test(cleaned)) return true;

    if (!allowLoopbackAndPrivate) {
      // ::1 (loopback) or fc00::/7 (unique local IPv6)
      if (cleaned === '::1' || cleaned === '0:0:0:0:0:0:0:1') return true;
      if (/^f[cd][0-9a-f]{2}:/i.test(cleaned)) return true;
    }
    return false;
  }

  return true;
}

/**
 * Validate a user-supplied AI provider baseUrl to defend against SSRF
 * against cloud metadata services and internal cluster/VPC hosts.
 */
export async function assertSafeProviderUrl(rawUrl?: string | null): Promise<void> {
  if (!rawUrl || !rawUrl.trim()) {
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ValidationError('Invalid provider base URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ValidationError('Provider base URL must use http:// or https://.');
  }

  if (parsed.username || parsed.password) {
    throw new ValidationError('Provider base URL must not include embedded credentials.');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host) {
    throw new ValidationError('Provider base URL must contain a valid hostname.');
  }

  if (ALWAYS_BLOCKED_HOSTS.has(host) || host.endsWith('.internal')) {
    throw new ValidationError('Access to internal metadata hostnames is forbidden.');
  }

  const allowLocal = config.env !== 'production';

  if (net.isIP(host)) {
    if (isForbiddenIp(host, allowLocal)) {
      throw new ValidationError(
        allowLocal
          ? 'Provider base URL IP address is restricted.'
          : 'Private, loopback, and link-local IP addresses are not allowed for remote provider URLs in production. Use a public HTTPS endpoint or tunnel.'
      );
    }
    return;
  }

  if (!allowLocal && (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || !host.includes('.'))) {
    throw new ValidationError(
      'Localhost and single-label internal hostnames are not allowed in production. Expose local models via a public HTTPS tunnel (e.g. Cloudflare Tunnel).'
    );
  }

  if (host === 'localhost' && allowLocal) {
    return;
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      throw new ValidationError('Unable to resolve provider base URL hostname.');
    }
    for (const rec of records) {
      if (isForbiddenIp(rec.address, allowLocal)) {
        throw new ValidationError('Provider base URL resolves to a restricted internal IP address.');
      }
    }
  } catch (err) {
    if (err instanceof ValidationError) {
      throw err;
    }
    throw new ValidationError('Unable to resolve provider base URL hostname.');
  }
}
