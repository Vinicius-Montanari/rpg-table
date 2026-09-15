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
  monsterId?: string; // criatura do bestiário
  hidden?: boolean; // oculto dos jogadores
}

export interface Attribute {
  value: number;
  modifier: number;
}

export interface HpStat {
  current: number;
  max: number;
}

export type SheetFieldType =
  | 'attribute'
  | 'skill'
  | 'number'
  | 'text'
  | 'longtext'
  | 'resource'
  | 'checkbox'
  | 'attack'
  | 'spell'
  | 'item';

export interface SheetField {
  id: string;
  label: string;
  type: SheetFieldType;
  value?: string | number | boolean;
  modifier?: number;
  ability?: string;
  proficient?: boolean;
  attackBonus?: number;
  damage?: string;
  damageType?: string;
  /** 0 = truque */
  spellLevel?: number;
  saveAbility?: string;
  saveDc?: number;
  heal?: string;
  quantity?: number;
  /** Máximo de um 'resource'. */
  max?: number;
  /** Marca o 'resource' como espaços de magia desse nível. */
  spellSlotLevel?: number;
}

export interface SheetSection {
  id: string;
  title: string;
  fields: SheetField[];
}

export interface CharacterSheet {
  _id: string;
  campaignId: string | null;
  ownerId: string;
  name: string;
  system: string;
  templateKey: string;
  isPublic: boolean;
  sections: SheetSection[];
  attributes: Record<string, Attribute>;
  derivedStats: { hp: HpStat } & Record<string, unknown>;
  inventory: unknown[];
  customData: Record<string, unknown>;
}

export interface SheetTemplateInfo {
  key: string;
  name: string;
  builtin: boolean;
}

export type MonsterKind = 'monster' | 'boss';
export interface LabelValue {
  label: string;
  value: string | number;
}
export interface MonsterSpell {
  name: string;
  description?: string;
}
export interface MonsterAttack {
  name: string;
  bonus?: string;
  damage?: string;
  notes?: string;
}
export interface Monster {
  _id: string;
  campaignId: string;
  ownerId: string;
  name: string;
  kind: MonsterKind;
  imageUrl: string | null;
  stats: LabelValue[];
  spells: MonsterSpell[];
  attacks: MonsterAttack[];
  customFields: LabelValue[];
  createdAt: string;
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
  combat?: CombatView;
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
  settings?: CampaignSettings;
}

/** Resumo de um personagem para o painel do grupo (GET /api/campaigns/:id/party). */
export interface PartyMember {
  sheetId: string;
  ownerId: string;
  name: string;
  summary: string | null;
  ac: number | null;
  hp: HpStat | null;
  hpPercent: number | null;
}

export type HpVisibility = 'numbers' | 'bar' | 'hidden';

export interface CampaignSettings {
  hpVisibility?: HpVisibility;
}

export interface CombatEntry {
  tokenId: string;
  score: number;
}

/** Combate como o servidor manda para quem está vendo (jogador não recebe oculto). */
export interface CombatView {
  active: boolean;
  round: number;
  /** Índice da vez em `order`; -1 quando a vez é de um token que este membro não vê. */
  turn: number;
  order: CombatEntry[];
  activeTokenId: string | null;
}

/** PV ao vivo de uma ficha, já com a visibilidade da campanha aplicada. */
export interface LiveHp {
  hp: HpStat | null;
  hpPercent: number | null;
}
