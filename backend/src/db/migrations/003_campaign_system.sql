-- Migração 003: sistema da campanha (D&D 5e / Personalizada)
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS system VARCHAR(40) NOT NULL DEFAULT 'custom';
