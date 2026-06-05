import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { env } from '../config/env.js';

export interface StoredFile {
  url: string;
  key: string;
  bytes: number;
}

/** Diretório local onde os uploads ficam (driver 'local'). */
export const UPLOADS_DIR = join(process.cwd(), 'uploads');

/**
 * Comprime uma imagem para WebP e a armazena, retornando a URL pública.
 * Driver 'local' grava em disco; driver 's3' envia para um bucket S3/R2.
 * `prefix` define a "pasta" lógica (ex.: 'maps', 'monsters').
 */
export async function storeImage(buffer: Buffer, prefix = 'maps'): Promise<StoredFile> {
  // Compressão para WebP (reduz drasticamente imagens .png/.jpg pesadas).
  const webp = await sharp(buffer).webp({ quality: 80 }).toBuffer();
  const key = `${prefix}/${randomUUID()}.webp`;

  if (env.storage.driver === 's3') {
    return uploadToS3(key, webp);
  }

  // Driver local: grava em /uploads e serve via @fastify/static.
  const fullPath = join(UPLOADS_DIR, key);
  await mkdir(join(UPLOADS_DIR, prefix), { recursive: true });
  await writeFile(fullPath, webp);
  return {
    url: `${env.storage.publicBaseUrl}/uploads/${key}`,
    key,
    bytes: webp.length,
  };
}

/** Envia para S3/R2 usando o AWS SDK (import dinâmico — opcional). */
async function uploadToS3(key: string, body: Buffer): Promise<StoredFile> {
  const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
  const s3 = new S3Client({
    region: env.storage.s3.region,
    endpoint: env.storage.s3.endpoint,
    credentials: {
      accessKeyId: env.storage.s3.accessKeyId,
      secretAccessKey: env.storage.s3.secretAccessKey,
    },
  });
  await s3.send(
    new PutObjectCommand({
      Bucket: env.storage.s3.bucket,
      Key: key,
      Body: body,
      ContentType: 'image/webp',
    }),
  );
  const base = env.storage.s3.publicBaseUrl || `${env.storage.s3.endpoint}/${env.storage.s3.bucket}`;
  return { url: `${base}/${key}`, key, bytes: body.length };
}
