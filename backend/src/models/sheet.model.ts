import { randomUUID } from 'node:crypto';
import { connectMongo } from '../config/mongo.js';
import { sectionsForTemplate, type SheetSection } from '../sheets/templates.js';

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
  /** null = ficha pessoal (biblioteca do usuário); senão pertence à campanha. */
  campaignId: string | null;
  ownerId: string;
  name: string;
  system: string;
  templateKey: string;
  isPublic: boolean;
  /** Estrutura flexível de seções/campos (camada de UI dinâmica). */
  sections: SheetSection[];
  attributes: Record<string, Attribute>;
  derivedStats: { hp: HpStat } & Record<string, unknown>;
  inventory: unknown[];
  customData: Record<string, unknown>;
}

const COLLECTION = 'character_sheets';

/** Campos do JSON que o PUT pode atualizar (nunca _id/campaignId/ownerId). */
const EDITABLE_KEYS = [
  'name',
  'system',
  'templateKey',
  'isPublic',
  'sections',
  'attributes',
  'derivedStats',
  'inventory',
  'customData',
] as const;

let indexesReady = false;
async function collection() {
  const db = await connectMongo();
  const col = db.collection<CharacterSheet>(COLLECTION);
  if (!indexesReady) {
    await col.createIndex({ campaignId: 1 });
    await col.createIndex({ ownerId: 1 });
    indexesReady = true;
  }
  return col;
}

export async function createSheet(input: {
  campaignId?: string | null;
  ownerId: string;
  name: string;
  system?: string;
  templateKey?: string;
  sections?: SheetSection[]; // override (ex.: template de usuário)
}): Promise<CharacterSheet> {
  const templateKey = input.templateKey ?? 'custom';
  const sheet: CharacterSheet = {
    _id: `sheet-${randomUUID()}`,
    campaignId: input.campaignId ?? null,
    ownerId: input.ownerId,
    name: input.name,
    system: input.system ?? (templateKey === 'dnd5e' ? 'DND_5E' : 'GENERIC'),
    templateKey,
    isPublic: false,
    sections: input.sections ?? sectionsForTemplate(templateKey),
    attributes: {},
    derivedStats: { hp: { current: 0, max: 0 } },
    inventory: [],
    customData: {},
  };
  const col = await collection();
  await col.insertOne(sheet);
  return sheet;
}

export async function getSheetById(id: string): Promise<CharacterSheet | null> {
  const col = await collection();
  return col.findOne({ _id: id });
}

export async function updateSheet(
  id: string,
  patch: Record<string, unknown>,
): Promise<CharacterSheet | null> {
  const set: Record<string, unknown> = {};
  for (const key of EDITABLE_KEYS) {
    if (patch[key] !== undefined) set[key] = patch[key];
  }
  const col = await collection();
  await col.updateOne({ _id: id }, { $set: set });
  return col.findOne({ _id: id });
}

/** Atualiza o HP atual (e opcionalmente o máximo) de uma ficha. */
export async function updateHp(id: string, current: number, max?: number): Promise<HpStat | null> {
  const set: Record<string, unknown> = { 'derivedStats.hp.current': current };
  if (typeof max === 'number') set['derivedStats.hp.max'] = max;
  const col = await collection();
  const res = await col.findOneAndUpdate(
    { _id: id },
    { $set: set },
    { returnDocument: 'after' },
  );
  return res?.derivedStats?.hp ?? null;
}

export async function listSheetsByCampaign(campaignId: string): Promise<CharacterSheet[]> {
  const col = await collection();
  return col.find({ campaignId }).toArray();
}

/** Lista todas as fichas de um usuário (biblioteca pessoal + de campanhas). */
export async function listSheetsByOwner(ownerId: string): Promise<CharacterSheet[]> {
  const col = await collection();
  return col.find({ ownerId }).sort({ _id: -1 }).toArray();
}

export async function deleteSheet(id: string): Promise<void> {
  const col = await collection();
  await col.deleteOne({ _id: id });
}
