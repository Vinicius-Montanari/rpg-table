/** Valores usados só em desenvolvimento, quando as variáveis de ambiente não existem. */
export const DEV_JWT_SECRETS = ['dev-access-secret', 'dev-refresh-secret'];

const MIN_LENGTH = 32;

interface SecretsConfig {
  isProd: boolean;
  jwt: { accessSecret: string; refreshSecret: string };
}

/**
 * Impede o servidor de subir em produção com segredos de desenvolvimento: com eles,
 * qualquer pessoa conseguiria assinar um token e entrar como outro usuário.
 * Devolve avisos para segredos curtos, que funcionam mas são fracos.
 */
export function checkJwtSecrets(cfg: SecretsConfig): string[] {
  if (!cfg.isProd) return [];
  const { accessSecret, refreshSecret } = cfg.jwt;
  const problemas: string[] = [];
  if (!accessSecret || DEV_JWT_SECRETS.includes(accessSecret)) {
    problemas.push('JWT_ACCESS_SECRET não foi definido');
  }
  if (!refreshSecret || DEV_JWT_SECRETS.includes(refreshSecret)) {
    problemas.push('JWT_REFRESH_SECRET não foi definido');
  }
  if (accessSecret && accessSecret === refreshSecret) {
    problemas.push('JWT_ACCESS_SECRET e JWT_REFRESH_SECRET precisam ser diferentes');
  }
  if (problemas.length > 0) {
    throw new Error(`Configuração insegura para produção: ${problemas.join('; ')}.`);
  }
  return [accessSecret, refreshSecret]
    .map((s, i) => (s.length < MIN_LENGTH ? `${i === 0 ? 'JWT_ACCESS_SECRET' : 'JWT_REFRESH_SECRET'} tem menos de ${MIN_LENGTH} caracteres` : ''))
    .filter(Boolean);
}
