import { API_BASE } from '../config';
import type {
  AuthUser,
  Campaign,
  CampaignSettings,
  CharacterSheet,
  HpVisibility,
  Monster,
  PartyMember,
  SheetSection,
  SheetTemplateInfo,
} from '../types';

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
  input: { name: string; description?: string; system?: 'dnd5e' | 'custom'; settings?: CampaignSettings },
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

export function listParty(token: string, campaignId: string) {
  return request<{ party: PartyMember[] }>(`/api/campaigns/${campaignId}/party`, {}, token);
}

// --- Fichas pessoais + templates ---
export function listMySheets(token: string) {
  return request<{ sheets: CharacterSheet[] }>('/api/sheets', {}, token);
}

export function createSheet(
  token: string,
  input: { name: string; templateKey?: string; campaignId?: string; system?: string },
) {
  return request<{ sheet: CharacterSheet }>(
    '/api/sheets',
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}

export function deleteSheet(token: string, id: string) {
  return request<{ ok: boolean }>(`/api/sheets/${id}`, { method: 'DELETE' }, token);
}

export function listSheetTemplates(token: string) {
  return request<{ templates: SheetTemplateInfo[] }>('/api/sheet-templates', {}, token);
}

export function saveSheetTemplate(token: string, name: string, sections: SheetSection[]) {
  return request<{ template: { _id: string; name: string } }>(
    '/api/sheet-templates',
    { method: 'POST', body: JSON.stringify({ name, sections }) },
    token,
  );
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

/** Upload genérico de imagem (ex.: monstro). Retorna a URL pública (WebP). */
export async function uploadCampaignImage(token: string, campaignId: string, file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(`${API_BASE}/api/campaigns/${campaignId}/image`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: fd,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error ?? `Erro ${res.status}`);
  return body as { url: string; bytes: number };
}

// --- Bestiário ---
export function listMonsters(token: string, campaignId: string) {
  return request<{ monsters: Monster[] }>(`/api/campaigns/${campaignId}/monsters`, {}, token);
}
export function createMonster(token: string, campaignId: string, input: { name: string; kind: 'monster' | 'boss' }) {
  return request<{ monster: Monster }>(
    `/api/campaigns/${campaignId}/monsters`,
    { method: 'POST', body: JSON.stringify(input) },
    token,
  );
}
export function updateMonster(token: string, campaignId: string, mid: string, patch: Partial<Monster>) {
  return request<{ monster: Monster }>(
    `/api/campaigns/${campaignId}/monsters/${mid}`,
    { method: 'PUT', body: JSON.stringify(patch) },
    token,
  );
}
export function deleteMonster(token: string, campaignId: string, mid: string) {
  return request<{ ok: boolean }>(`/api/campaigns/${campaignId}/monsters/${mid}`, { method: 'DELETE' }, token);
}

// --- Configurações da mesa e dados do mestre ---
export function updateCampaignSettings(token: string, campaignId: string, settings: { hpVisibility: HpVisibility }) {
  return request<{ campaign: Campaign }>(`/api/campaigns/${campaignId}/settings`, { method: 'PATCH', body: JSON.stringify(settings) }, token);
}
export function getGmNotes(token: string, campaignId: string) {
  return request<{ text: string }>(`/api/campaigns/${campaignId}/notes`, {}, token);
}
export function saveGmNotes(token: string, campaignId: string, text: string) {
  return request<{ ok: boolean }>(`/api/campaigns/${campaignId}/notes`, { method: 'PUT', body: JSON.stringify({ text }) }, token);
}
export function getGmHotbar(token: string, campaignId: string) {
  return request<{ hotbar: Record<string, unknown> | null }>(`/api/campaigns/${campaignId}/gm-hotbar`, {}, token);
}
export function saveGmHotbar(token: string, campaignId: string, hotbar: object) {
  return request<{ ok: boolean }>(`/api/campaigns/${campaignId}/gm-hotbar`, { method: 'PUT', body: JSON.stringify({ hotbar }) }, token);
}
