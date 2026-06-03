import { MongoClient, type Db } from 'mongodb';
import { env } from './env.js';

/**
 * Cliente do MongoDB (banco de fichas / JSON flexível vtt_sheets).
 */
export const mongoClient = new MongoClient(env.mongo.uri, {
  serverSelectionTimeoutMS: 3000,
});

let mongoDb: Db | null = null;

/**
 * Conecta ao MongoDB (idempotente) e retorna a instância do banco.
 */
export async function connectMongo(): Promise<Db> {
  if (!mongoDb) {
    await mongoClient.connect();
    mongoDb = mongoClient.db(env.mongo.database);
  }
  return mongoDb;
}

/**
 * Executa um ping para validar a conexão com o Mongo.
 * Usado no healthcheck.
 */
export async function checkMongo(): Promise<boolean> {
  const db = await connectMongo();
  await db.command({ ping: 1 });
  return true;
}
