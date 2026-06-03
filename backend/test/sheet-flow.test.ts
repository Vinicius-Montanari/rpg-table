import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import type { Server as IOServer } from 'socket.io';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import bcrypt from 'bcryptjs';
import { buildApp } from '../src/app.js';
import { attachRealtime } from '../src/realtime/socket.js';
import { signAccessToken } from '../src/config/jwt.js';
import { pgPool } from '../src/config/postgres.js';
import { connectMongo, mongoClient } from '../src/config/mongo.js';
import { createUser, type User } from '../src/models/user.model.js';
import { createCampaign, type Campaign } from '../src/models/campaign.model.js';
import { createSheet, updateSheet } from '../src/models/sheet.model.js';
import { buildAttributeRoll } from '../src/sheets/clickToRoll.js';

describe('Click-to-Roll (unitário, puro)', () => {
  it('modificador +2 -> "/r 1d20+2"', () => {
    expect(buildAttributeRoll(2)).toBe('/r 1d20+2');
  });
  it('modificador negativo -> "/r 1d20-1"', () => {
    expect(buildAttributeRoll(-1)).toBe('/r 1d20-1');
  });
});

describe('Fluxo fim-a-fim: Ficha -> Chat -> WebSocket', () => {
  let app: FastifyInstance;
  let ioServer: IOServer;
  let url: string;
  let owner: User;
  let camp: Campaign;
  let sheetId: string;

  beforeAll(async () => {
    app = await buildApp({ logger: false });
    ioServer = attachRealtime(app.server);
    await app.listen({ port: 0, host: '127.0.0.1' });
    url = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;

    const hash = await bcrypt.hash('senha123', 4);
    const r = Math.floor(Math.random() * 1e9);
    owner = await createUser({ username: `fo${r}`, name: 'Dono', email: `fo${r}@vtt.dev`, passwordHash: hash });
    camp = await createCampaign({ name: 'Mesa Flow', creatorId: owner.id });

    // Injeta a ficha com Destreza (modificador +2).
    const sheet = await createSheet({ campaignId: camp.id, ownerId: owner.id, name: 'Legolas' });
    await updateSheet(sheet._id, { attributes: { destreza: { value: 14, modifier: 2 } } });
    sheetId = sheet._id;
  });

  afterAll(async () => {
    ioServer.close();
    await app.close();
    const db = await connectMongo();
    await db.collection('character_sheets').deleteMany({ campaignId: camp.id });
    await db.collection('chat_logs').deleteMany({ campaignId: camp.id });
    await pgPool.query('DELETE FROM users WHERE id = $1', [owner.id]);
    await pgPool.end();
    await mongoClient.close();
  });

  it('clicar em Destreza (+2) gera dice_result com fórmula "1d20+2"', async () => {
    const token = signAccessToken(owner.id);
    const socket = ioClient(url, { auth: { token }, transports: ['websocket'], reconnection: false });

    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    await new Promise<void>((resolve) => socket.emit('join_campaign', { campaignId: camp.id }, () => resolve()));

    // Simula o clique: lê o modificador da ficha (como o frontend faria) e dispara /r.
    const sheetDb = await (await connectMongo())
      .collection('character_sheets')
      .findOne({ _id: sheetId } as never);
    const modifier = (sheetDb as any).attributes.destreza.modifier as number;
    const command = buildAttributeRoll(modifier);

    const dicePromise = new Promise<any>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout dice_result')), 4000);
      socket.once('dice_result', (d) => {
        clearTimeout(t);
        resolve(d);
      });
    });

    socket.emit('send_message', { campaignId: camp.id, content: command });
    const result = await dicePromise;

    expect(result.type).toBe('dice');
    expect(result.roll.formula).toBe('1d20+2');
    expect(result.roll.rolls).toHaveLength(1);
    expect(result.roll.total).toBe(result.roll.rolls[0] + 2);

    socket.disconnect();
  });
});
