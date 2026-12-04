# VTT, mesa virtual de RPG

Mesa de RPG no navegador, em tempo real. O mestre cria a campanha, sobe o mapa e convida os
jogadores pelo código. Na mesa, cada um move o próprio token, rola dados no chat e usa a ficha do
personagem.

## O que tem

- **Tabuleiro** em Canvas, com grid, snap, zoom, névoa pintada pelo mestre e mapa enviado por upload
  (convertido para WebP).
- **Chat com dados:** `/r 2d20kh1+5` (vantagem com `kh` e `kl`), sussurro com `/w` e rolagem
  secreta do mestre com `/gmroll`. As rolagens são feitas no servidor.
- **Fichas** com template completo de D&D 5e ou campos livres, ataques, magias e itens. Clicar num
  atributo rola o dado, e o PV editado aparece na barra do token para todos.
- **Combate:** iniciativa com turnos, barra de ações com atalhos e tokens e PV ocultos. O servidor
  decide quem vê o quê, conforme o papel de cada um.
- **Bestiário** da campanha, com monstros e chefes, imagem, atributos e ações.

## Stack

| Parte | Tecnologias |
| --- | --- |
| Backend | Node, TypeScript, Fastify, Socket.IO, Zod e JWT |
| Bancos | PostgreSQL para usuários e campanhas, MongoDB para fichas, chat e tabuleiros salvos, e Redis para o estado vivo da mesa, a presença e as sessões |
| Frontend | React, Vite, Zustand, Tailwind e shadcn/ui |

## Rodar localmente

Com Docker:

```bash
cp .env.example backend/.env
docker compose up -d                                          # Postgres, Mongo e Redis
cd backend && npm install && npm run migrate && npm run dev   # http://localhost:3333
cd frontend && npm install && npm run dev                     # http://localhost:5173
```

Sem Docker, no Windows, `scripts/db-start.ps1` sobe bancos portáteis guardados em `.dev-db/`, e
`scripts/db-stop.ps1` derruba.

## Testes

```bash
cd backend && npm test     # integração: precisa dos três bancos no ar
cd frontend && npm test    # unitários, sem banco
cd frontend && npm run check:design
```

## Deploy

O passo a passo para o EasyPanel está em [DEPLOY.md](DEPLOY.md), e o blueprint do Render em
[render.yaml](render.yaml). Em produção (`NODE_ENV=production`), o backend não sobe sem
`JWT_ACCESS_SECRET` e `JWT_REFRESH_SECRET` próprios. Atrás de proxy, ele lê o IP real pelo
`X-Forwarded-For` (`TRUST_PROXY`) para limitar as tentativas de login por pessoa.

## Documentação

- [docs/api.md](docs/api.md): rotas REST e eventos do Socket.IO.
- [docs/design.md](docs/design.md): tokens de cor e regras da interface.
- [docs/specs/](docs/specs/): requisitos e as especificações de cada fase.
