export interface GridConfig {
  enabled: boolean;
  size: number;
  color: string;
}

export interface Token {
  id: string;
  name: string;
  imageUrl: string;
  x: number; // célula do grid
  y: number; // célula do grid
  ownerId: string;
  size?: number; // em células (1 = 1x1)
  characterSheetId?: string; // vínculo com a ficha (Fase 4)
}

export interface Attribute {
  value: number;
  modifier: number;
}

export interface HpStat {
  current: number;
  max: number;
}

export interface CharacterSheet {
  _id: string;
  campaignId: string;
  ownerId: string;
  name: string;
  system: string;
  isPublic: boolean;
  attributes: Record<string, Attribute>;
  derivedStats: { hp: HpStat } & Record<string, unknown>;
  inventory: unknown[];
  customData: Record<string, unknown>;
}

/** Área revelada da névoa (círculo em coordenadas de mundo/pixel). */
export interface FogReveal {
  x: number;
  y: number;
  r: number;
}

export interface BoardState {
  mapUrl: string | null;
  grid: GridConfig;
  fogOfWarRevealed: FogReveal[];
  tokens: Token[];
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
}

export type CampaignRole = 'GM' | 'PLAYER';
export type CampaignSystem = 'dnd5e' | 'custom';

export interface Campaign {
  id: string;
  name: string;
  description: string | null;
  invite_code: string;
  creator_id: string;
  system: CampaignSystem;
  created_at: string;
  role: CampaignRole;
}
