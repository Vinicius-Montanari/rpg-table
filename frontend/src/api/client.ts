import { API_BASE } from '../config';
import type { AuthUser, Campaign, CharacterSheet } from '../types';

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body?.error ?? `Erro ${res.status}`);
  }
  return body as T;
}

export function login(email: string, password: string) {
  return request<{ user: AuthUser; accessToken: string; refreshToken: string }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );
}

export function register(input: { name: string; username: string; email: string; password: string }) {
  return request<{ user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listCampaigns(token: string) {
  return request<{ campaigns: Campaign[] }>('/api/campaigns', {}, token);
}

export function createCampaign(
  token: string,
  input: { name: string; description?: string; system?: 'dnd5e' | 'custom' },
) {
  return request<{ campaign: Campaign }>(
    '/api/campaigns',
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}

export function joinCampaign(token: string, inviteCode: string) {
  return request<{ campaign: Campaign }>(
    '/api/campaigns/join',
    { method: 'POST', body: JSON.stringify({ invite_code: inviteCode }) },
    token,
  );
}

// --- Fichas ---
export function createSheet(token: string, input: { campaignId: string; name: string; system?: string }) {
  return request<{ sheet: CharacterSheet }>(
    '/api/sheets',
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}

export function getSheet(token: string, id: string) {
  return request<{ sheet: CharacterSheet }>(`/api/sheets/${id}`, {}, token);
}

export function updateSheet(token: string, id: string, patch: Partial<CharacterSheet>) {
  return request<{ sheet: CharacterSheet }>(
    `/api/sheets/${id}`,
    { method: 'PUT', body: JSON.stringify(patch) },
    token,
  );
}

export function listCampaignSheets(token: string, campaignId: string) {
  return request<{ sheets: CharacterSheet[] }>(`/api/campaigns/${campaignId}/sheets`, {}, token);
}

/** Upload do mapa (multipart). Retorna a URL pública (WebP) gerada pelo backend. */
export async function uploadMap(token: string, campaignId: string, file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(`${API_BASE}/api/campaigns/${campaignId}/map`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: fd,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error ?? `Erro ${res.status}`);
  return body as { mapUrl: string; bytes: number };
}
