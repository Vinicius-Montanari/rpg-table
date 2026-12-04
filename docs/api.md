# API do VTT

REST em `/api` e eventos do Socket.IO. Tudo exige `Authorization: Bearer <accessToken>`, menos `/health` e as rotas de `/api/auth`.

## Saúde
- `GET /health` → `{ "status": "ok", "database": "connected" }`

## Autenticação
- `POST /api/auth/register` → cria usuário `{ name, username, email, password }` (201)
- `POST /api/auth/login` → `{ email, password }` → `{ user, accessToken, refreshToken }`
- `POST /api/auth/refresh` → `{ refreshToken }` → novo par de tokens
- `GET /api/users/me` → protegida (header `Authorization: Bearer <accessToken>`)

Access Token expira em 15min; Refresh Token em 7 dias (armazenado no Redis).
Login, cadastro e refresh aceitam 10, 5 e 30 tentativas por minuto e por IP (configurável por `RATE_LIMIT_*`); acima disso a resposta é `429`.


## Campanhas (todas com Bearer Token)
- `POST /api/campaigns` → cria mesa `{ name, description? }`, gera `invite_code` e marca criador como `GM`
- `GET /api/campaigns` → lista campanhas do usuário com seu `role` (GM/PLAYER)
- `POST /api/campaigns/join` → `{ invite_code }` → entra como `PLAYER`
- `DELETE /api/campaigns/:id` → só o `GM` deleta (cascade nos membros + limpeza de Mongo/Redis)

## WebSocket (Socket.IO, no mesmo host e porta do HTTP)
Handshake autenticado por JWT: `io(url, { auth: { token: <accessToken> } })`.
- Eventos: `join_campaign { campaignId }` (entra na sala + presença no Redis), `campaign_event { campaignId, ... }` (broadcast restrito à sala)
- Presença: Set Redis `campaign:<id>:online_users` (add no join, remove no disconnect)
- Testes: `cd backend && npm test` (Vitest — auth, isolamento de salas e presença no Redis)

## Chat e dados (evento `send_message`)
Payload: `{ campaignId, content }`. Roteamento no backend:
- `/r XdY+Z` ou `/roll` → calcula no servidor (crypto seguro) e emite `dice_result`
- `/w <username> <msg>` → emite `whisper_message` só ao alvo, ao GM e ao remetente
- texto normal → emite `chat_message` para a sala
- Histórico: persistido no MongoDB (`chat_logs`); ao dar `join_campaign` o cliente recebe `chat_history` com as últimas 50 (sussurros filtrados por privacidade)
- Dice Parser isolado em módulo puro ([dice/parser.ts](../backend/src/dice/parser.ts)); limite de 100 dados (RF16)

## Tabuleiro
Estado vive no Redis (`campaign_board:<id>`) e é persistido periodicamente no MongoDB (`campaign_boards`).
- Eventos GM/Player: `move_token` (jogador só move o próprio token; GM move qualquer), `add_token`/`remove_token` (GM), `update_fog` (GM), `set_map`/`update_grid` (GM)
- Ao dar `join_campaign` o cliente recebe `board_state` (mapa, grid, tokens, fog)
- Broadcasts: `token_moved`, `token_added`, `token_removed`, `fog_updated`, `board_updated`
- Snap-to-grid puro ([board/grid.ts](../backend/src/board/grid.ts)); lock por campanha serializa mutações concorrentes

## Fichas
Fichas customizáveis em JSON no MongoDB (`character_sheets`).
- REST (JWT): `POST /api/sheets` (valida membership no Postgres), `GET /api/sheets/:id` (dono/GM/pública), `PUT /api/sheets/:id` (dono/GM)
- **Click-to-Roll**: clicar num atributo dispara `send_message` com `/r 1d20+<modificador>` → `dice_result` no chat
- **Vínculo token↔ficha**: token tem `characterSheetId`; **duplo-clique** no token abre a ficha
- **Sync de HP**: editar HP emite `update_sheet_stat` → broadcast `sheet_stat_updated` (tempo real) + escrita assíncrona no Mongo (não trava a fila do WS) → **barra de vida** desenhada acima do token (RF30)
- Módulo puro [clickToRoll.ts](../backend/src/sheets/clickToRoll.ts) (espelhado no front)

## Upload de imagens
- `POST /api/campaigns/:id/map` (GM): multipart, até 20 MB, convertido para WebP com o sharp e guardado no disco local ou num bucket S3/R2 (ver [storage.ts](../backend/src/storage/storage.ts)). A nova URL vai para o tabuleiro de todos na sala.
- `POST /api/campaigns/:id/image` (GM): mesma coisa, para imagens do bestiário.
