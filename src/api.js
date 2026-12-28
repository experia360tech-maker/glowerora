const configuredOrigin = import.meta.env.VITE_API_URL;

if (!configuredOrigin) {
  throw new Error('VITE_API_URL is missing. Set it in the project .env file.');
}

const apiOrigin = new URL(configuredOrigin).origin;
const localHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const apiBase = `${localHost || __VERCEL__ ? '' : apiOrigin}/api/v1`;
const tokens = new Map();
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
export const setToken = (panel, token) => token ? tokens.set(panel, token) : tokens.delete(panel);
export const clearTokens = () => tokens.clear();

export async function api(path, { method = 'GET', body, panel, auth = Boolean(panel), response = 'json', signal } = {}) {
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
      method,
      headers,
      body: requestBody,
      signal,
    });
  } catch (error) {
    throw new ApiError(`Could not reach the marketplace API at ${apiOrigin}. ${error.message}`, { payload: error });
  }

  if (!result.ok) {
    const payload = await result.json().catch(() => null);
    if (result.status === 401 && panel) setToken(panel, null);
    throw new ApiError(payload?.message || `Request failed (${result.status})`, {
      status: result.status,
      fields: payload?.errors || {},
      payload,
    });
  }
  if (response === 'blob') return result.blob();
  if (result.status === 204) return null;
  return result.json();
}

export const unwrap = response => response?.data ?? response;

export function listData(response) {
  const data = unwrap(response);
  return Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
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
