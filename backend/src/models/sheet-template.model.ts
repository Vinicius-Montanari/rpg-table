import { randomUUID } from 'node:crypto';
import { connectMongo } from '../config/mongo.js';
import type { SheetSection } from '../sheets/templates.js';

export interface SheetTemplate {
  _id: string;
  ownerId: string;
  name: string;
  sections: SheetSection[];
  createdAt: Date;
}

const COLLECTION = 'sheet_templates';

export async function createTemplate(input: {
  ownerId: string;
  name: string;
  sections: SheetSection[];
}): Promise<SheetTemplate> {
  const tpl: SheetTemplate = {
    _id: `tpl-${randomUUID()}`,
    ownerId: input.ownerId,
    name: input.name,
    sections: input.sections,
    createdAt: new Date(),
  };
  const db = await connectMongo();
  await db.collection<SheetTemplate>(COLLECTION).insertOne(tpl);
  return tpl;
}

export async function listTemplatesByOwner(ownerId: string): Promise<SheetTemplate[]> {
  const db = await connectMongo();
  return db.collection<SheetTemplate>(COLLECTION).find({ ownerId }).sort({ createdAt: -1 }).toArray();
}

export async function getTemplateById(id: string): Promise<SheetTemplate | null> {
  const db = await connectMongo();
  return db.collection<SheetTemplate>(COLLECTION).findOne({ _id: id });
}
