# Plataforma VTT (Virtual Tabletop)

Plataforma de RPG de Mesa Virtual. Desenvolvimento incremental guiado pelas specs em `*.md`.

## Status
- **Fase 1.01 — Setup do Ambiente e Infraestrutura** ✅
- **Fase 1.02 — Autenticação JWT e Usuários** ✅
- **Fase 1.03 — Campanhas e Permissões (GM/Player)** ✅
- **Fase 2.01 — WebSocket Setup (Socket.IO + salas + presença)** ✅
- **Fase 2.02 — Chat em Tempo Real + Dice Parser** ✅
- **Fase 3.01 — Tabuleiro/Tokens/Fog (backend + testes)** ✅
- **Fase 3.02 — Frontend do Tabuleiro (Vite + React + Canvas + Zustand)** ✅
- **Fase 4.01 — Fichas Dinâmicas (backend + frontend)** ✅
- **Fase 5.01 — Polimento, Upload/WebP, Docker e Deploy** ✅ _(deploy em nuvem/S3 documentado, não executado)_
- **Dashboard + Fichas flexíveis + Bestiário** ✅ — sidebar (Financeiro/Fichas/Campanhas); fichas como biblioteca pessoal com template D&D 5e completo e campos dinâmicos; campanhas com sistema (D&D/custom) e bestiário (monstros/boss com imagem, status, magias, ataques)

## Stack
- Backend: Node.js + TypeScript + Fastify
- Bancos: PostgreSQL (`vtt_core`), MongoDB (`vtt_sheets`), Redis (uso futuro)

## Estrutura
```
frontend/           # SPA Vite + React + TS (tabuleiro Canvas)
  src/
    components/     # Login, CampaignPicker, BoardView, Toolbar, BoardCanvas
    store/          # Zustand: auth, board, tools
    realtime/       # socket.io-client (sincroniza o board store)
    board/grid.ts   # snap-to-grid (espelha o backend)
backend/            # API Fastify + TypeScript
  src/
    config/         # env, conexões Postgres e Mongo
    controllers/    # handlers (healthcheck)
    models/         # (vazio nesta fase)
    routes/         # registro de rotas
    server.ts       # bootstrap do servidor (porta 3333)
docker-compose.yml  # Postgres + Mongo + Redis (quando houver Docker)
scripts/            # start/stop dos bancos portáteis (dev sem Docker)
.dev-db/            # binários e dados dos bancos portáteis (ignorado no git)
```

## Como rodar

### Opção A — Docker (recomendado quando disponível)
```bash
cp .env.example backend/.env   # ajuste se necessário
docker compose up -d
cd backend && npm install && npm run dev
```

### Opção B — Bancos portáteis locais (ambiente atual, sem Docker)
Os binários de PostgreSQL e MongoDB já foram baixados em `.dev-db/`.

```powershell
# 1. Subir os bancos
powershell -ExecutionPolicy Bypass -File scripts\db-start.ps1

# 2. Rodar o backend
cd backend
npm install
npm run dev

# 3. Parar os bancos ao final
powershell -ExecutionPolicy Bypass -File scripts\db-stop.ps1
```

> Após subir os bancos, rode a migração uma vez: `cd backend && npm run migrate`

## Endpoints

### Fase 1.01
- `GET /health` → `{ "status": "ok", "database": "connected" }`

### Fase 1.02 — Auth
- `POST /api/auth/register` → cria usuário `{ name, username, email, password }` (201)
- `POST /api/auth/login` → `{ email, password }` → `{ user, accessToken, refreshToken }`
- `POST /api/auth/refresh` → `{ refreshToken }` → novo par de tokens
- `GET /api/users/me` → protegida (header `Authorization: Bearer <accessToken>`)

Access Token expira em 15min; Refresh Token em 7 dias (armazenado no Redis).

### Fase 1.03 — Campanhas (todas protegidas por Bearer Token)
- `POST /api/campaigns` → cria mesa `{ name, description? }`, gera `invite_code` e marca criador como `GM`
- `GET /api/campaigns` → lista campanhas do usuário com seu `role` (GM/PLAYER)
- `POST /api/campaigns/join` → `{ invite_code }` → entra como `PLAYER`
- `DELETE /api/campaigns/:id` → só o `GM` deleta (cascade nos membros + limpeza de Mongo/Redis)

### Fase 2.01 — WebSocket (Socket.IO, mesmo host/porta do HTTP)
Handshake autenticado por JWT: `io(url, { auth: { token: <accessToken> } })`.
- Eventos: `join_campaign { campaignId }` (entra na sala + presença no Redis), `campaign_event { campaignId, ... }` (broadcast restrito à sala)
- Presença: Set Redis `campaign:<id>:online_users` (add no join, remove no disconnect)
- Testes: `cd backend && npm test` (Vitest — auth, isolamento de salas e presença no Redis)

### Fase 2.02 — Chat + Dados (evento `send_message`)
Payload: `{ campaignId, content }`. Roteamento no backend:
- `/r XdY+Z` ou `/roll` → calcula no servidor (crypto seguro) e emite `dice_result`
- `/w <username> <msg>` → emite `whisper_message` só ao alvo, ao GM e ao remetente
- texto normal → emite `chat_message` para a sala
- Histórico: persistido no MongoDB (`chat_logs`); ao dar `join_campaign` o cliente recebe `chat_history` com as últimas 50 (sussurros filtrados por privacidade)
- Dice Parser isolado em módulo puro ([dice/parser.ts](backend/src/dice/parser.ts)); limite de 100 dados (RF16)

### Fase 3.01 — Tabuleiro (backend)
Estado vive no Redis (`campaign_board:<id>`) e é persistido periodicamente no MongoDB (`campaign_boards`).
- Eventos GM/Player: `move_token` (jogador só move o próprio token; GM move qualquer), `add_token`/`remove_token` (GM), `update_fog` (GM), `set_map`/`update_grid` (GM)
- Ao dar `join_campaign` o cliente recebe `board_state` (mapa, grid, tokens, fog)
- Broadcasts: `token_moved`, `token_added`, `token_removed`, `fog_updated`, `board_updated`
- Snap-to-grid puro ([board/grid.ts](backend/src/board/grid.ts)); lock por campanha serializa mutações concorrentes

### Fase 3.02 — Frontend do Tabuleiro
SPA em `frontend/` (Vite + React + TS + Zustand + socket.io-client). Como rodar:
```powershell
# com backend + bancos no ar:
cd frontend
npm install
npm run dev   # http://localhost:5173
```
- **Login/cadastro** → seleção/criação de campanha → **tabuleiro**
- **Canvas** ([BoardCanvas.tsx](frontend/src/components/BoardCanvas.tsx)): render do mapa + grid + tokens; **zoom** (scroll), **pan** (botão do meio / Espaço+arrastar)
- **Tokens**: arrastar com **snap-to-grid**; envio `move_token` limitado a 1/20ms durante o arrasto + final no soltar
- **Névoa**: camada com `globalCompositeOperation='destination-out'` (semitransparente p/ GM, opaca p/ jogador); pincel do GM via `update_fog`
- **Toolbar GM**: ligar/desligar grid, tamanho, definir mapa, adicionar token, ferramenta de névoa
- Estado em tempo real via Zustand, sincronizado pelos eventos do backend

### Fase 4.01 — Fichas Dinâmicas
Fichas customizáveis em JSON no MongoDB (`character_sheets`).
- REST (JWT): `POST /api/sheets` (valida membership no Postgres), `GET /api/sheets/:id` (dono/GM/pública), `PUT /api/sheets/:id` (dono/GM)
- **Click-to-Roll**: clicar num atributo dispara `send_message` com `/r 1d20+<modificador>` → `dice_result` no chat
- **Vínculo token↔ficha**: token tem `characterSheetId`; **duplo-clique** no token abre a ficha
- **Sync de HP**: editar HP emite `update_sheet_stat` → broadcast `sheet_stat_updated` (tempo real) + escrita assíncrona no Mongo (não trava a fila do WS) → **barra de vida** desenhada acima do token (RF30)
- Módulo puro [clickToRoll.ts](backend/src/sheets/clickToRoll.ts) (espelhado no front)

### Fase 5.01 — Polimento e Deploy
- **UI Tailwind** (tema dark imersivo): dashboard de 3 painéis — [LeftPanel](frontend/src/components/LeftPanel.tsx) (presença + ferramentas), Canvas central, [RightPanel](frontend/src/components/RightPanel.tsx) (abas Chat/Rolagens e Fichas). Menu de contexto no botão direito ([ContextMenu](frontend/src/components/ContextMenu.tsx)) e transições suaves.
- **Chat completo na UI** ([ChatPanel](frontend/src/components/ChatPanel.tsx)) + **presença** em tempo real (lista de jogadores online).
- **Canvas otimizado**: `requestAnimationFrame` com **lazy rendering** (só redesenha quando há mudança/interação) — ocioso = 0 redraws.
- **Upload de mapa**: `POST /api/campaigns/:id/map` (GM) → Multer/multipart, limite 20MB, **compressão WebP (sharp)**, [abstração de storage](backend/src/storage/storage.ts) (disco local ou **S3/R2** via env) → propaga a URL ao tabuleiro.
- **Produção**: Dockerfiles multi-stage ([backend](backend/Dockerfile)/[frontend](frontend/Dockerfile)), config por env (`DATABASE_URL`/`REDIS_URL`/`MONGO_URL`), CORS restrito por `FRONTEND_ORIGIN`, blueprints de deploy ([render.yaml](render.yaml), [fly.toml](backend/fly.toml)).

> Não validável neste ambiente (sem Docker/cloud/S3): tamanho da imagem Docker, deploy em nuvem e upload real para S3. Os artefatos estão prontos; o upload foi validado com storage local.

## Validação
```bash
curl http://localhost:3333/health
# -> { "status": "ok", "database": "connected" }
```
