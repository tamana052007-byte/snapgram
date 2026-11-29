const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
let accessToken = null;
let refreshPromise = null;

export const setAccessToken = (token) => { accessToken = token; };
export const getAccessToken = () => accessToken;
export const getSocketUrl = () => new URL(API_URL).origin;

async function renewToken() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_URL}/auth/refresh`, {
      method: 'POST', credentials: 'include'
    }).then(async (response) => {
      if (response.status === 204) {
        accessToken = null;
        return null;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Session expired');
      accessToken = data.accessToken;
      return data;
    }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

export async function api(path, options = {}, retry = true) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${API_URL}${path}`, {
    ...options, headers, credentials: 'include'
  });
  if (response.status === 401 && retry && path !== '/auth/refresh' && path !== '/auth/login' && path !== '/auth/register') {
    try {
      await renewToken();
      return api(path, options, false);
    } catch {
      accessToken = null;
    }
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}

export function refreshSession() { return renewToken(); }
