import { connectMongo } from '../config/mongo.js';

const NOTES = 'campaign_notes';
const HOTBARS = 'gm_hotbars';

export async function getGmNotes(campaignId: string): Promise<string> {
  const db = await connectMongo();
  const doc = await db.collection(NOTES).findOne({ campaignId });
  return typeof doc?.text === 'string' ? doc.text : '';
}

export async function saveGmNotes(campaignId: string, text: string): Promise<void> {
  const db = await connectMongo();
  await db.collection(NOTES).updateOne({ campaignId }, { $set: { campaignId, text, updatedAt: new Date() } }, { upsert: true });
}

export async function getGmHotbar(campaignId: string, userId: string): Promise<Record<string, unknown> | null> {
  const db = await connectMongo();
  const doc = await db.collection(HOTBARS).findOne({ campaignId, userId });
  return (doc?.hotbar as Record<string, unknown> | undefined) ?? null;
}

export async function saveGmHotbar(campaignId: string, userId: string, hotbar: Record<string, unknown>): Promise<void> {
  const db = await connectMongo();
  await db.collection(HOTBARS).updateOne({ campaignId, userId }, { $set: { campaignId, userId, hotbar, updatedAt: new Date() } }, { upsert: true });
}
