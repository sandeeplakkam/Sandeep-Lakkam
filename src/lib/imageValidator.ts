import type { ImageValidationResult } from '../types/kaamnear.ts';
import { auth } from './firebase.ts';

const validationCache: Record<string, ImageValidationResult> = {};

export function isLocalAssetPath(rawUrl: string): boolean {
  return (
    rawUrl.startsWith('/src/assets/') ||
    rawUrl.startsWith('/assets/')
  );
}

export function isSafeHttpUrl(rawUrl: string): { valid: boolean; reason?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'URL is empty.' };
  }
  if (isLocalAssetPath(trimmed)) {
    if (trimmed.includes('..') || trimmed.includes('\\')) {
      return { valid: false, reason: 'Invalid local asset path.' };
    }
    return { valid: true };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Malformed URL syntax. Include https:// or http://.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      reason: `Unsupported URL scheme "${parsed.protocol}". Only http: and https: are permitted.`,
    };
  }
  return { valid: true };
}

function verifyBrowserDecode(
  url: string,
  timeoutMs = 7000
): Promise<{ ok: boolean; width?: number; height?: number; reason?: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        img.src = '';
        resolve({ ok: false, reason: 'Image decode timed out before rendering.' });
      }
    }, timeoutMs);

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          resolve({ ok: true, width: img.naturalWidth, height: img.naturalHeight });
        } else {
          resolve({ ok: false, reason: 'Image decoded with zero dimensions.' });
        }
      }
    };

    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve({ ok: false, reason: 'Browser could not decode image bytes at this URL.' });
      }
    };

    img.src = url;
  });
}

/**
 * Validates URL syntax and verifies live image reachability BEFORE mounting an <img> in the DOM.
 * External URLs are probed server-side via /api/media/validate-image (checking HTTP 2xx status
 * and image/* MIME type without CORS opacity), followed by client-side Image() decode verification.
 */
export async function checkImageUrlReachable(
  rawUrl: string,
  options?: { bypassCache?: boolean }
): Promise<ImageValidationResult> {
  const url = rawUrl.trim();
  const checkedAt = new Date().toISOString();

  if (!options?.bypassCache && validationCache[url]) {
    return validationCache[url];
  }

  const syntaxCheck = isSafeHttpUrl(url);
  if (!syntaxCheck.valid) {
    const failed: ImageValidationResult = {
      url,
      reachable: false,
      reason: syntaxCheck.reason,
      checkedAt,
    };
    return failed;
  }

  const start = performance.now();

  // For local bundled assets, verify via HEAD + Image decode
  if (isLocalAssetPath(url)) {
    try {
      const headRes = await fetch(url, { method: 'HEAD' });
      const contentType = headRes.headers.get('content-type') || '';
      if (!headRes.ok || (contentType && !contentType.startsWith('image/'))) {
        const failed: ImageValidationResult = {
          url,
          reachable: false,
          statusCode: headRes.status,
          contentType,
          latencyMs: Math.round(performance.now() - start),
          reason: !headRes.ok
            ? `Local asset returned HTTP ${headRes.status}.`
            : `Expected image/* content-type, received "${contentType}".`,
          checkedAt,
        };
        validationCache[url] = failed;
        return failed;
      }

      const decoded = await verifyBrowserDecode(url);
      const result: ImageValidationResult = {
        url,
        reachable: decoded.ok,
        statusCode: headRes.status,
        contentType: contentType || 'image/jpeg',
        latencyMs: Math.round(performance.now() - start),
        dimensions:
          decoded.width && decoded.height
            ? { width: decoded.width, height: decoded.height }
            : undefined,
        reason: decoded.ok ? undefined : decoded.reason,
        checkedAt,
      };
      validationCache[url] = result;
      return result;
    } catch {
      return {
        url,
        reachable: false,
        latencyMs: Math.round(performance.now() - start),
        reason: 'Could not reach local image asset.',
        checkedAt,
      };
    }
  }

  // External HTTP(S) URL: server-side reachability & MIME probe first (avoids CORS opaque responses)
  try {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    if (!token) {
      return {
        url,
        reachable: false,
        latencyMs: Math.round(performance.now() - start),
        reason: 'Sign in to validate external remote image URLs.',
        checkedAt,
      };
    }

    const probeRes = await fetch('/api/media/validate-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ url }),
    });

    const probeData = (await probeRes.json()) as {
      reachable: boolean;
      statusCode?: number;
      contentType?: string;
      contentLength?: number;
      latencyMs?: number;
      reason?: string;
    };

    if (!probeRes.ok || !probeData.reachable) {
      const failed: ImageValidationResult = {
        url,
        reachable: false,
        statusCode: probeData.statusCode,
        contentType: probeData.contentType,
        latencyMs: probeData.latencyMs ?? Math.round(performance.now() - start),
        reason: probeData.reason || 'Remote image URL is unreachable.',
        checkedAt,
      };
      validationCache[url] = failed;
      return failed;
    }

    // Confirm browser decodeability as final pre-render gate
    const decoded = await verifyBrowserDecode(url);
    const result: ImageValidationResult = {
      url,
      reachable: decoded.ok,
      statusCode: probeData.statusCode,
      contentType: probeData.contentType,
      contentLength: probeData.contentLength,
      latencyMs: probeData.latencyMs ?? Math.round(performance.now() - start),
      dimensions:
        decoded.width && decoded.height
          ? { width: decoded.width, height: decoded.height }
          : undefined,
      reason: decoded.ok ? undefined : decoded.reason,
      checkedAt,
    };
    validationCache[url] = result;
    return result;
  } catch {
    return {
      url,
      reachable: false,
      latencyMs: Math.round(performance.now() - start),
      reason: 'Reachability probe failed due to a network error.',
      checkedAt,
    };
  }
}
