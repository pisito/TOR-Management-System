export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export type Role = 'sales' | 'reviewer' | 'admin' | 'superadmin';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('tor_token');
}

export function getUser(): User | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('tor_user');
  return raw ? JSON.parse(raw) : null;
}

export function setSession(token: string, user: User) {
  localStorage.setItem('tor_token', token);
  localStorage.setItem('tor_user', JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem('tor_token');
  localStorage.removeItem('tor_user');
}

export async function api<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      msg = body.error || msg;
    } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// Download the blank fill-in survey template (.md).
export async function downloadSurveyTemplate() {
  const res = await fetch(`${API_URL}/api/survey-template`);
  if (!res.ok) throw new Error('Template download failed');
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="(.+?)"/);
  const filename = match ? match[1] : 'tor-survey-template.md';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Trigger a file download from an authenticated export endpoint.
export async function downloadExport(appId: number, format: 'json' | 'md', checkpointId?: number) {
  const token = getToken();
  const qs = new URLSearchParams({ format });
  if (checkpointId) qs.set('checkpoint', String(checkpointId));
  const res = await fetch(`${API_URL}/api/applications/${appId}/export?${qs}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="(.+?)"/);
  const filename = match ? match[1] : `tor-app-${appId}.${format}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
