-- Migração 004: configurações da campanha (visibilidade de PV e futuras)
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS settings JSONB NOT NULL DEFAULT '{}'::jsonb;
