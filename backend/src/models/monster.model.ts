import { randomUUID } from 'node:crypto';
import { connectMongo } from '../config/mongo.js';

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
  createdAt: Date;
}

const COLLECTION = 'campaign_monsters';

let indexReady = false;
async function collection() {
  const db = await connectMongo();
  const col = db.collection<Monster>(COLLECTION);
  if (!indexReady) {
    await col.createIndex({ campaignId: 1 });
    indexReady = true;
  }
  return col;
}

const EDITABLE = ['name', 'kind', 'imageUrl', 'stats', 'spells', 'attacks', 'customFields'] as const;

export async function listMonsters(campaignId: string): Promise<Monster[]> {
  const col = await collection();
  return col.find({ campaignId }).sort({ createdAt: -1 }).toArray();
}

export async function getMonster(id: string): Promise<Monster | null> {
  const col = await collection();
  return col.findOne({ _id: id });
}

export async function createMonster(input: {
  campaignId: string;
  ownerId: string;
  name: string;
  kind?: MonsterKind;
}): Promise<Monster> {
  const monster: Monster = {
    _id: `mon-${randomUUID()}`,
    campaignId: input.campaignId,
    ownerId: input.ownerId,
    name: input.name,
    kind: input.kind ?? 'monster',
    imageUrl: null,
    stats: [],
    spells: [],
    attacks: [],
    customFields: [],
    createdAt: new Date(),
  };
  const col = await collection();
  await col.insertOne(monster);
  return monster;
}

export async function updateMonster(id: string, patch: Record<string, unknown>): Promise<Monster | null> {
  const set: Record<string, unknown> = {};
  for (const key of EDITABLE) if (patch[key] !== undefined) set[key] = patch[key];
  const col = await collection();
  await col.updateOne({ _id: id }, { $set: set });
  return col.findOne({ _id: id });
}

export async function deleteMonster(id: string): Promise<void> {
  const col = await collection();
  await col.deleteOne({ _id: id });
}

export async function deleteCampaignMonsters(campaignId: string): Promise<void> {
  const col = await collection();
  await col.deleteMany({ campaignId });
}
