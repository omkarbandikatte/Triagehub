const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'triagehub.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Error thrown for any failed request; carries status and field details. */
export class ApiRequestError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }

  /** False when the server couldn't be reached at all (status 0); true for any HTTP error response. */
  get reachedServer() {
    return this.status > 0;
  }

  /** Maps server details ("body.title") to { title: "message" } for forms. */
  fieldErrors() {
    return Object.fromEntries(this.details.map((d) => [d.field.replace(/^(body|query|params)\./, ''), d.message]));
  }
}

/**
 * fetch wrapper: adds the token, parses JSON, and turns non-2xx responses
 * into ApiRequestError. A 401 fires an event so AuthContext can sign out.
 */
export async function request(path, { method = 'GET', body, query } = {}) {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') return;
      (Array.isArray(v) ? v : [v]).forEach((item) => url.searchParams.append(k, item));
    });
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiRequestError('Cannot reach the server. Check that the API is running.', 0);
  }

  if (res.status === 204) return null;
  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'));
    const err = payload?.error;
    throw new ApiRequestError(err?.message || `Request failed (${res.status})`, res.status, err?.details);
  }
  return payload;
}
