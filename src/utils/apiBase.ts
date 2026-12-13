const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const RESOLVED_API_BASE =
  RAW_API_BASE ||
  (typeof window !== 'undefined' && window.location.hostname === 'mhbvst.github.io'
    ? 'https://hospital-pro-xray-scheduler.onrender.com'
    : '');

export function getResolvedApiBase(): string {
  return RESOLVED_API_BASE;
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${RESOLVED_API_BASE}${normalizedPath}`;
}

export function buildWsUrl(wsPath: string): string {
  const normalizedPath = wsPath.startsWith('/') ? wsPath : `/${wsPath}`;
  if (RESOLVED_API_BASE) {
    try {
      const parsed = new URL(RESOLVED_API_BASE);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      const basePath = parsed.pathname.replace(/\/+$/, '');
      return `${wsProto}//${parsed.host}${basePath}${normalizedPath}`;
    } catch {
      // Fall through to window.location
    }
  }
  if (typeof window === 'undefined') {
    return normalizedPath;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${normalizedPath}`;
}

let lastWarmupAt = 0;
let warmupPromise: Promise<void> | null = null;

/**
 * Ping /healthz once when entering online modes so sleeping free-tier backends
 * (e.g. Render) start waking up immediately before/during WebSocket handshake.
 */
export function warmUpBackend(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const now = Date.now();
  if (warmupPromise && now - lastWarmupAt < 15_000) {
    return warmupPromise;
  }
  if (now - lastWarmupAt < 30_000) {
    return Promise.resolve();
  }
  lastWarmupAt = now;
  warmupPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      await fetch(buildApiUrl('/healthz'), {
        cache: 'no-store',
        signal: controller.signal,
      });
    } catch {
      // Non-fatal wake-up attempt
    } finally {
      window.clearTimeout(timer);
    }
  })();
  return warmupPromise;
}

export async function fetchJsonWithRetry<T>(
  path: string,
  opts?: { timeoutMs?: number; retries?: number; fallbackErrorMessage?: string }
): Promise<T> {
  const url = buildApiUrl(path);
  const timeoutMs = opts?.timeoutMs ?? 12_000;
  const maxAttempts = (opts?.retries ?? 1) + 1;
  let lastErr: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer =
      controller && typeof window !== 'undefined'
        ? window.setTimeout(() => controller.abort(), timeoutMs)
        : null;

    try {
      const res = await fetch(url, {
        cache: 'no-store',
        signal: controller?.signal,
      });

      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt + 1 < maxAttempts) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }

      const data = (await res.json().catch(() => null)) as
        | (T & { ok?: boolean; message?: string })
        | null;

      if (!res.ok) {
        const msg =
          data && typeof data === 'object' && typeof data.message === 'string' && data.message
            ? data.message
            : opts?.fallbackErrorMessage || `Lỗi máy chủ (${res.status})`;
        const err = new Error(msg) as Error & { status?: number };
        err.status = res.status;
        throw err;
      }

      if (!data || typeof data !== 'object') {
        throw new Error(opts?.fallbackErrorMessage || 'Phản hồi từ máy chủ không hợp lệ.');
      }

      return data as T;
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number })?.status;
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const isTransient = err instanceof TypeError || isAbort || status === 502 || status === 503 || status === 504;
      if (attempt + 1 < maxAttempts && isTransient) {
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }
      if (isAbort) {
        throw new Error('Máy chủ phản hồi chậm hoặc đang khởi động lại. Vui lòng thử lại sau vài giây.');
      }
      if (err instanceof TypeError) {
        throw new Error('Không thể kết nối tới máy chủ trực tuyến. Kiểm tra mạng Internet và thử lại.');
      }
      throw err;
    } finally {
      if (timer !== null && typeof window !== 'undefined') {
        window.clearTimeout(timer);
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error(opts?.fallbackErrorMessage || 'Không thể kết nối máy chủ.');
}
