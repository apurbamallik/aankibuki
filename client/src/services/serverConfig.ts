import { safeLocalGet, safeLocalSet } from '../utils/safeStorage';

const STORAGE_KEY = 'aankibuki_server_url';

export const BACKEND_MISSING_CODE = 'BACKEND_URL_MISSING';

const ENV_RAW_URL =
  (import.meta.env.VITE_SOCKET_URL as string | undefined) ||
  (import.meta.env.VITE_API_URL as string | undefined) ||
  '';

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(trimmed)) return `http://${trimmed}`;
  return `https://${trimmed}`;
}

function readQueryServerParam(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('server')?.trim();
    if (val) {
      const normalized = normalizeServerUrl(val);
      if (normalized) {
        safeLocalSet(STORAGE_KEY, normalized);
        return normalized;
      }
    }
  } catch {
    // ignore URL parse issues
  }
  return '';
}

let queryOverrideUrl = readQueryServerParam();

export const SERVER_CHANGED_EVENT = 'aankibuki:server-changed';

export function getConfiguredExternalBackendUrl(): string {
  if (queryOverrideUrl) return queryOverrideUrl;
  const stored = safeLocalGet(STORAGE_KEY);
  if (stored) {
    const norm = normalizeServerUrl(stored);
    if (norm) return norm;
  }
  return normalizeServerUrl(ENV_RAW_URL);
}

export function getBackendBaseUrl(): string {
  const external = getConfiguredExternalBackendUrl();
  if (external) return external;
  return typeof window !== 'undefined' ? window.location.origin : '';
}

export function setCustomServerUrl(rawUrl: string): string {
  const normalized = normalizeServerUrl(rawUrl);
  queryOverrideUrl = normalized;
  safeLocalSet(STORAGE_KEY, normalized);

  if (typeof window !== 'undefined') {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('server')) {
        if (normalized) {
          url.searchParams.set('server', normalized);
        } else {
          url.searchParams.delete('server');
        }
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // ignore URL history failures
    }
    window.dispatchEvent(new CustomEvent(SERVER_CHANGED_EVENT, { detail: { url: normalized } }));
  }

  return normalized;
}

export function isStaticOnlyHostname(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.vercel.app') || host.endsWith('.netlify.app') || host.endsWith('.pages.dev');
}

export async function probeBackendHealth(baseUrl: string): Promise<boolean> {
  if (!baseUrl || typeof fetch !== 'function') return false;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctrl ? setTimeout(() => ctrl.abort(), 4500) : null;
  try {
    const res = await fetch(`${baseUrl}/api/health`, {
      mode: 'cors',
      cache: 'no-store',
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) return false;
    const data = (await res.json()) as { status?: string };
    return data?.status === 'ok';
  } catch {
    return false;
  } finally {
    if (t) clearTimeout(t);
  }
}
