import { useApp } from './store';

/** Tiny typed API client with JWT refresh + offline-tolerant behaviour. */

const BASE = (import.meta as any).env?.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const { auth, setAuth, signOut } = useApp.getState();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
  };
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Offline — changes are saved on this device and will sync later.');
  }

  if (res.status === 401 && retry && auth.refresh) {
    const ok = await tryRefresh();
    if (ok) return request<T>(path, init, false);
    signOut();
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (body as any).error ?? res.statusText);
  return body as T;
}

async function tryRefresh(): Promise<boolean> {
  const { auth, setAuth } = useApp.getState();
  if (!auth.refresh) return false;
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: auth.refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    setAuth({ token: data.token, refresh: data.refresh });
    return true;
  } catch {
    return false;
  }
}

export const api = {
  register: (email: string, password: string, name: string) =>
    request<{ token: string; refresh: string; user: { id: string; email: string; name: string } }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; refresh: string; user: { id: string; email: string; name: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ user: any; profile: any }>('/me'),
  saveProfile: (profile: unknown) => request<{ ok: true; plan: unknown }>('/me/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  getPlan: () => request<{ plan: unknown }>('/me/plan'),
  syncLogs: (logs: unknown[]) => request<{ ok: true; saved: number }>('/sync/logs', { method: 'POST', body: JSON.stringify({ logs }) }),
  syncTracks: (tracks: unknown[]) => request<{ ok: true; saved: number }>('/sync/tracks', { method: 'POST', body: JSON.stringify({ tracks }) }),
  syncDaily: (days: unknown[]) => request<{ ok: true; saved: number }>('/sync/daily', { method: 'POST', body: JSON.stringify({ days }) }),
  leaderboard: () => request<{ rows: { name: string; xp: number; level: number; streak: number }[] }>('/leaderboard'),
  health: () => request<{ ok: boolean; version: string }>('/health'),
};

/** Push everything the device has to the server (called on login + periodically). */
export async function syncAll(): Promise<{ ok: boolean; message: string }> {
  const s = useApp.getState();
  if (!s.auth.token) return { ok: false, message: 'Sign in to sync across devices.' };
  try {
    if (s.profile) await api.saveProfile(s.profile);
    await api.syncLogs(s.logs.slice(0, 100));
    await api.syncTracks(s.tracks.slice(0, 40));
    await api.syncDaily(Object.values(s.daily));
    return { ok: true, message: 'Synced to your account.' };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? 'Sync failed' };
  }
}
