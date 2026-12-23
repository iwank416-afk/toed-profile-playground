const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const TOKEN_KEY = 'toed_admin_jwt';

export interface PostItem {
  id: number;
  slug: string;
  title: string;
  content: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EdgeTelemetryEntry {
  id: string;
  at: string;
  source: 'live' | 'simulated';
  method: string;
  path: string;
  status: number;
  toedBypass: string | null;
  toedMode: string | null;
  toedHits: string | null;
  summary: string;
  tarpit?: TarpitPayload;
}

export interface AuthUser {
  id?: number;
  sub?: number;
  username: string;
  role: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType?: string;
  user?: AuthUser;
}

export interface TarpitPayload {
  status: string;
  hits?: number;
  intervalMs?: number;
  nodes?: Array<{ step: number; c: number[] }>;
}

export class ToedApiError extends Error {
  status: number;
  tarpit?: TarpitPayload;
  toedMode?: string | null;

  constructor(message: string, status: number, opts?: { tarpit?: TarpitPayload; toedMode?: string | null }) {
    super(message);
    this.name = 'ToedApiError';
    this.status = status;
    this.tarpit = opts?.tarpit;
    this.toedMode = opts?.toedMode ?? null;
  }
}

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token: string): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function buildSimulatedTarpitError(hits = 3, intervalMs = 1500): ToedApiError {
  const nodes = Array.from({ length: 5 }, (_, step) => ({
    step,
    c: [
      Number((0.12 - step * 0.014).toFixed(5)),
      Number((-0.1 - step * 0.008).toFixed(5)),
      Number((-0.81 - step * 0.19).toFixed(5)),
      Number((0.38 + step * 0.17).toFixed(5)),
    ],
  }));

  return new ToedApiError(
    `[SIMULASI] Header X-Toed-Mode: tarpit (X-Toed-Hits: ${hits}) menahan rute /admin/posts.`,
    200,
    {
      toedMode: 'tarpit',
      tarpit: { status: 'syncing', hits, intervalMs, nodes },
    },
  );
}

async function requestJson<T>(path: string, init: RequestInit = {}, token?: string): Promise<{ data: T; bypass?: string | null }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const activeToken = token ?? getStoredToken();
  if (activeToken) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const toedMode = res.headers.get('X-Toed-Mode');
  const bypass = res.headers.get('X-Toed-Bypass');
  const rawText = await res.text();

  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  const isTarpit =
    toedMode === 'tarpit' ||
    (typeof parsed === 'object' &&
      parsed !== null &&
      'status' in parsed &&
      (parsed as TarpitPayload).status === 'syncing' &&
      'nodes' in parsed);

  if (isTarpit) {
    throw new ToedApiError('Request ditahan oleh Toed tarpit pada rute /admin/* (tidak ada bypass JWT admin).', res.status || 200, {
      tarpit: parsed as TarpitPayload,
      toedMode: toedMode || 'tarpit',
    });
  }

  if (!res.ok) {
    const msg =
      typeof parsed === 'object' && parsed !== null && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : `HTTP ${res.status}`;
    throw new ToedApiError(msg, res.status, { toedMode });
  }

  return { data: parsed as T, bypass };
}

export const api = {
  baseUrl: API_BASE,
  listPublicPosts: () => requestJson<PostItem[]>('/api/posts', {}, ''),
  getPublicPostBySlug: (slug: string) => requestJson<PostItem>(`/api/posts/${encodeURIComponent(slug)}`, {}, ''),
  login: (username: string, password: string) =>
    requestJson<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }, ''),
  me: (token: string) => requestJson<{ user: AuthUser }>('/auth/me', {}, token),
  adminListPosts: (token: string) => requestJson<PostItem[]>('/admin/posts', {}, token),
  adminCreatePost: (token: string, payload: { title: string; slug?: string; content: string; published: boolean }) =>
    requestJson<PostItem>('/admin/posts', { method: 'POST', body: JSON.stringify(payload) }, token),
  adminUpdatePost: (
    token: string,
    id: number,
    payload: Partial<{ title: string; slug: string; content: string; published: boolean }>,
  ) => requestJson<PostItem>(`/admin/posts/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),
  adminDeletePost: (token: string, id: number) =>
    requestJson<{ deleted: boolean; id: number }>(`/admin/posts/${id}`, { method: 'DELETE' }, token),
};