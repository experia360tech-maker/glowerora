const configuredOrigin = import.meta.env.VITE_API_URL;

if (!configuredOrigin) {
  throw new Error('VITE_API_URL is missing. Set it in the project .env file.');
}

const apiOrigin = new URL(configuredOrigin).origin;
const localHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const apiBase = `${localHost || __VERCEL__ ? '' : apiOrigin}/api/v1`;
const tokens = new Map();
// Public GETs are safe to reuse briefly in memory. Authenticated responses are
// deliberately excluded so data never crosses account or role boundaries.
const publicCache = new Map();
const inFlightPublic = new Map();
const MAX_PUBLIC_CACHE_ENTRIES = 100;
const tunnelHeaders = new URL(apiOrigin).hostname.endsWith('.ngrok-free.dev')
  ? { 'ngrok-skip-browser-warning': 'true' }
  : {};

export class ApiError extends Error {
  constructor(message, { status, fields = {}, payload = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.payload = payload;
  }
}

export const apiOriginUrl = apiOrigin;
export const getToken = panel => tokens.get(panel) || null;
export const setToken = (panel, token) => {
  const previous = tokens.get(panel);
  if (previous !== token) clearPublicApiCache();
  return token ? tokens.set(panel, token) : tokens.delete(panel);
};
export const clearTokens = () => tokens.clear();

export function clearPublicApiCache() {
  publicCache.clear();
  inFlightPublic.clear();
}

function publicCacheTtl(path) {
  const pathname = path.split('?')[0].replace(/\/$/, '');
  if (/^\/categories(?:\/|$)/.test(pathname) || /^\/brands(?:\/|$)/.test(pathname)) return 30 * 60_000;
  if (/^\/products\/[^/]+$/.test(pathname)) return 3 * 60_000;
  if (/^\/products(?:\/|$)/.test(pathname) || /^\/(?:collections|banners)(?:\/|$)/.test(pathname)) return 5 * 60_000;
  return 0;
}

function rememberPublic(key, value, ttl) {
  if (!ttl) return;
  if (publicCache.size >= MAX_PUBLIC_CACHE_ENTRIES) {
    const oldest = publicCache.keys().next().value;
    if (oldest !== undefined) publicCache.delete(oldest);
  }
  publicCache.set(key, { value, expiresAt: Date.now() + ttl });
}

export async function api(path, { method = 'GET', body, panel, auth = Boolean(panel), response = 'json', signal } = {}) {
  const cacheTtl = method === 'GET' && !auth && response === 'json' ? publicCacheTtl(path) : 0;
  const dedupe = Boolean(cacheTtl && !signal);
  const cacheKey = `${method}:${path}`;
  if (cacheTtl) {
    const cached = publicCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (cached) publicCache.delete(cacheKey);
    const pending = dedupe && inFlightPublic.get(cacheKey);
    if (pending) return pending;
  }
  const performRequest = async () => {
    const headers = { Accept: 'application/json', ...tunnelHeaders };
    const token = panel ? getToken(panel) : null;
    if (auth && token) headers.Authorization = `Bearer ${token}`;
    let requestBody = body;
    if (body !== undefined && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }

    let result;
    try {
      result = await fetch(`${apiBase}${path.startsWith('/') ? path : `/${path}`}`, {
        method, headers, body: requestBody, signal,
      });
    } catch (error) {
      throw new ApiError(`Could not reach the marketplace API at ${apiOrigin}. ${error.message}`, { payload: error });
    }

    if (!result.ok) {
      const payload = await result.json().catch(() => null);
      if (result.status === 401 && panel) setToken(panel, null);
      throw new ApiError(payload?.message || `Request failed (${result.status})`, {
        status: result.status, fields: payload?.errors || {}, payload,
      });
    }
    if (response === 'blob') return result.blob();
    if (result.status === 204) return null;
    return result.json();
  };

  if (cacheTtl) {
    const request = performRequest().then(data => {
      rememberPublic(cacheKey, data, cacheTtl);
      return data;
    }).finally(() => { if (dedupe) inFlightPublic.delete(cacheKey); });
    if (dedupe) inFlightPublic.set(cacheKey, request);
    return request;
  }
  const data = await performRequest();
  if (method !== 'GET') clearPublicApiCache();
  return data;
}

export const unwrap = response => response?.data ?? response;

export function listData(response) {
  const data = unwrap(response);
  if (Array.isArray(data)) return data;
  for (const key of ['data', 'items', 'products', 'categories', 'results']) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

export async function login(email, password, panel) {
  const result = await api('/auth/login', { method: 'POST', auth: false, body: { email, password, panel } });
  setToken(panel, result.token);
  return result.user;
}

export async function logout(panel) {
  try {
    if (getToken(panel)) await api('/auth/logout', { method: 'POST', panel });
  } finally {
    setToken(panel, null);
  }
}
