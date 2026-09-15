import { randomInt } from 'node:crypto';
import { pgPool } from '../config/postgres.js';

export type CampaignRole = 'GM' | 'PLAYER';

export type CampaignSystem = 'dnd5e' | 'custom';

export type HpVisibility = 'numbers' | 'bar' | 'hidden';

export interface CampaignSettings {
  /** Quanto do PV dos outros o jogador vê. Padrão: 'bar'. */
  hpVisibility?: HpVisibility;
}

export const hpVisibilityOf = (settings: CampaignSettings | null | undefined): HpVisibility => settings?.hpVisibility ?? 'bar';

export interface Campaign {
  id: string;
  name: string;
  description: string | null;
  invite_code: string;
  creator_id: string;
  system: CampaignSystem;
  settings: CampaignSettings;
  created_at: Date;
}

/** Campanha com o papel do usuário atual (para listagem). */
export interface CampaignWithRole extends Campaign {
  role: CampaignRole;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem caracteres ambíguos
const CODE_LENGTH = 8;

function randomCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** Gera um invite_code garantidamente livre de colisão no banco. */
export async function generateUniqueInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomCode();
    const { rowCount } = await pgPool.query(
      'SELECT 1 FROM campaigns WHERE invite_code = $1',
      [code],
    );
    if (!rowCount) return code;
  }
  throw new Error('Não foi possível gerar um invite_code único');
}

/**
 * Cria a campanha e insere o criador como GM, em uma única transação.
 */
export async function createCampaign(input: {
  name: string;
  description?: string | null;
  creatorId: string;
  system?: CampaignSystem;
  settings?: CampaignSettings;
}): Promise<Campaign> {
  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');
    const inviteCode = await generateUniqueInviteCode();

    const { rows } = await client.query<Campaign>(
      `INSERT INTO campaigns (name, description, invite_code, creator_id, system, settings)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [input.name, input.description ?? null, inviteCode, input.creatorId, input.system ?? 'custom', JSON.stringify(input.settings ?? {})],
    );
    const campaign = rows[0];

    await client.query(
      `INSERT INTO campaign_members (campaign_id, user_id, role)
       VALUES ($1, $2, 'GM')`,
      [campaign.id, input.creatorId],
    );

    await client.query('COMMIT');
    return campaign;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Lista as campanhas que o usuário participa, com o papel dele. */
export async function listCampaignsForUser(userId: string): Promise<CampaignWithRole[]> {
  const { rows } = await pgPool.query<CampaignWithRole>(
    `SELECT c.*, m.role
     FROM campaigns c
     JOIN campaign_members m ON m.campaign_id = c.id
     WHERE m.user_id = $1
     ORDER BY c.created_at DESC`,
    [userId],
  );
  return rows;
}

export async function findByInviteCode(code: string): Promise<Campaign | null> {
  const { rows } = await pgPool.query<Campaign>(
    'SELECT * FROM campaigns WHERE invite_code = $1',
    [code],
  );
  return rows[0] ?? null;
}

export async function findCampaignById(id: string): Promise<Campaign | null> {
  const { rows } = await pgPool.query<Campaign>(
    'SELECT * FROM campaigns WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

/** Retorna o ID do GM (Mestre) da campanha, ou null se não houver. */
export async function getGmId(campaignId: string): Promise<string | null> {
  const { rows } = await pgPool.query<{ user_id: string }>(
    `SELECT user_id FROM campaign_members WHERE campaign_id = $1 AND role = 'GM' LIMIT 1`,
    [campaignId],
  );
  return rows[0]?.user_id ?? null;
}

/** Retorna o papel do usuário na campanha, ou null se não for membro. */
export async function getMemberRole(
  campaignId: string,
  userId: string,
): Promise<CampaignRole | null> {
  const { rows } = await pgPool.query<{ role: CampaignRole }>(
    'SELECT role FROM campaign_members WHERE campaign_id = $1 AND user_id = $2',
    [campaignId, userId],
  );
  return rows[0]?.role ?? null;
}

/**
 * Adiciona o usuário como PLAYER. Retorna false se ele já for membro.
 */
export async function addPlayer(campaignId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pgPool.query(
    `INSERT INTO campaign_members (campaign_id, user_id, role)
     VALUES ($1, $2, 'PLAYER')
     ON CONFLICT (campaign_id, user_id) DO NOTHING`,
    [campaignId, userId],
  );
  return rowCount === 1;
}

/** Deleta a campanha (cascade remove os membros). */
export async function deleteCampaign(id: string): Promise<void> {
  await pgPool.query('DELETE FROM campaigns WHERE id = $1', [id]);
}

/** Mescla as configurações informadas nas atuais. */
export async function updateCampaignSettings(id: string, patch: CampaignSettings): Promise<Campaign | null> {
  const { rows } = await pgPool.query<Campaign>(
    `UPDATE campaigns SET settings = settings || $2::jsonb WHERE id = $1 RETURNING *`,
    [id, JSON.stringify(patch)],
  );
  return rows[0] ?? null;
}
