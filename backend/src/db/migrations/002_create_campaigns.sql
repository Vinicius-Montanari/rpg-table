-- Migração 002: campanhas e membros (Fase 1.03)

CREATE TABLE IF NOT EXISTS campaigns (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(150) NOT NULL,
  description TEXT,
  invite_code VARCHAR(10) NOT NULL UNIQUE,
  creator_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Papel do membro dentro da campanha.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'campaign_role') THEN
    CREATE TYPE campaign_role AS ENUM ('GM', 'PLAYER');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS campaign_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        campaign_role NOT NULL DEFAULT 'PLAYER',
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_campaign_member UNIQUE (campaign_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_campaign_members_user ON campaign_members(user_id);
