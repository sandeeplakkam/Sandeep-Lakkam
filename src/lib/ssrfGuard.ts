import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fe80:')) return true; // link-local
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
  if (normalized.startsWith('::ffff:')) {
    const v4 = normalized.slice('::ffff:'.length);
    if (net.isIPv4(v4)) return isPrivateOrReservedIpv4(v4);
  }
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    lower === 'metadata'
  ) {
    return true;
  }
  return false;
}

async function assertSafeRemoteUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Malformed URL syntax.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Unsupported scheme "${parsed.protocol}". Only http and https are allowed.`);
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname;
  if (isBlockedHostname(hostname)) {
    throw new Error('Private or local network hosts are blocked.');
  }

  const ipType = net.isIP(hostname);
  if (ipType === 4 && isPrivateOrReservedIpv4(hostname)) {
    throw new Error('Private or loopback IPv4 addresses are blocked.');
  }
  if (ipType === 6 && isPrivateOrReservedIpv6(hostname)) {
    throw new Error('Private or loopback IPv6 addresses are blocked.');
  }

  if (ipType === 0) {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      throw new Error('Hostname could not be resolved.');
    }
    for (const rec of records) {
      if (rec.family === 4 && isPrivateOrReservedIpv4(rec.address)) {
        throw new Error('Resolved host points to a private IPv4 address.');
      }
      if (rec.family === 6 && isPrivateOrReservedIpv6(rec.address)) {
        throw new Error('Resolved host points to a private IPv6 address.');
      }
    }
  }

  return parsed;
}

export interface ImageProbeOutput {
  reachable: boolean;
  statusCode?: number;
  contentType?: string;
  contentLength?: number;
  latencyMs: number;
  reason?: string;
}

export async function probeRemoteImageUrl(rawUrl: string): Promise<ImageProbeOutput> {
  const started = Date.now();
  let currentUrl = rawUrl.trim();
  const maxRedirects = 3;

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const safeUrl = await assertSafeRemoteUrl(currentUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);

      try {
        let response = await fetch(safeUrl.toString(), {
          method: 'HEAD',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.5',
            'User-Agent': 'DailyJobs-ImageReachabilityProbe/1.0',
          },
        });

        // Some CDNs return 405/403 on HEAD; fall back to tiny ranged GET
        if (response.status === 405 || response.status === 403 || response.status === 501) {
          response = await fetch(safeUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              Range: 'bytes=0-63',
              Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.5',
              'User-Agent': 'DailyJobs-ImageReachabilityProbe/1.0',
            },
          });
        }

        clearTimeout(timeout);

        // Handle safe redirects manually so each hop is checked against SSRF rules
        if (
          response.status >= 300 &&
          response.status < 400 &&
          response.headers.get('location')
        ) {
          if (hop === maxRedirects) {
            return {
              reachable: false,
              statusCode: response.status,
              latencyMs: Date.now() - started,
              reason: 'Too many redirects while resolving image URL.',
            };
          }
          currentUrl = new URL(
            response.headers.get('location')!,
            safeUrl.toString()
          ).toString();
          continue;
        }

        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        const contentLengthHeader = response.headers.get('content-length');
        const contentLength = contentLengthHeader ? Number(contentLengthHeader) : undefined;

        if (!response.ok) {
          return {
            reachable: false,
            statusCode: response.status,
            contentType,
            latencyMs: Date.now() - started,
            reason: `Remote server returned HTTP ${response.status}.`,
          };
        }

        if (!contentType.startsWith('image/')) {
          return {
            reachable: false,
            statusCode: response.status,
            contentType: contentType || 'unknown',
            latencyMs: Date.now() - started,
            reason: `URL returned non-image MIME type "${contentType || 'unknown'}".`,
          };
        }

        return {
          reachable: true,
          statusCode: response.status,
          contentType,
          contentLength: Number.isFinite(contentLength) ? contentLength : undefined,
          latencyMs: Date.now() - started,
        };
      } finally {
        clearTimeout(timeout);
      }
    }

    return {
      reachable: false,
      latencyMs: Date.now() - started,
      reason: 'Redirect limit exceeded.',
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Connection timed out after 6 seconds.'
          : err.message
        : 'Host could not be reached.';
    return {
      reachable: false,
      latencyMs: Date.now() - started,
      reason: message,
    };
  }
}
