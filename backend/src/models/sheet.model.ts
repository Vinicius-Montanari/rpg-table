import { randomUUID } from 'node:crypto';
import { connectMongo } from '../config/mongo.js';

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

const COLLECTION = 'character_sheets';

/** Campos do JSON que o PUT pode atualizar (nunca _id/campaignId/ownerId). */
const EDITABLE_KEYS = [
  'name',
  'system',
  'isPublic',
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
  campaignId: string;
  ownerId: string;
  name: string;
  system?: string;
}): Promise<CharacterSheet> {
  const sheet: CharacterSheet = {
    _id: `sheet-${randomUUID()}`,
    campaignId: input.campaignId,
    ownerId: input.ownerId,
    name: input.name,
    system: input.system ?? 'GENERIC',
    isPublic: false,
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
