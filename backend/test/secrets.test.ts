import { describe, expect, it } from 'vitest';
import { checkJwtSecrets } from '../src/config/secrets.js';

const forte = (c: string) => c.repeat(40);

describe('checkJwtSecrets', () => {
  it('não exige nada fora de produção', () => {
    expect(checkJwtSecrets({ isProd: false, jwt: { accessSecret: 'dev-access-secret', refreshSecret: 'dev-refresh-secret' } })).toEqual([]);
  });

  it('impede subir em produção com os segredos de desenvolvimento', () => {
    expect(() =>
      checkJwtSecrets({ isProd: true, jwt: { accessSecret: 'dev-access-secret', refreshSecret: 'dev-refresh-secret' } }),
    ).toThrow(/JWT_ACCESS_SECRET.*JWT_REFRESH_SECRET/);
  });

  it('impede subir em produção com segredo vazio ou repetido', () => {
    expect(() => checkJwtSecrets({ isProd: true, jwt: { accessSecret: '', refreshSecret: forte('b') } })).toThrow(/JWT_ACCESS_SECRET/);
    expect(() => checkJwtSecrets({ isProd: true, jwt: { accessSecret: forte('a'), refreshSecret: forte('a') } })).toThrow(/diferentes/);
  });

  it('aceita segredos fortes e só avisa dos curtos', () => {
    expect(checkJwtSecrets({ isProd: true, jwt: { accessSecret: forte('a'), refreshSecret: forte('b') } })).toEqual([]);
    expect(checkJwtSecrets({ isProd: true, jwt: { accessSecret: 'curto-mas-definido', refreshSecret: forte('b') } })).toEqual([
      'JWT_ACCESS_SECRET tem menos de 32 caracteres',
    ]);
  });
});
