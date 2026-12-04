# Deploy na VPS Hostinger via EasyPanel (GitHub)

Guia para subir a plataforma VTT no **EasyPanel** usando deploy a partir do **GitHub**.

## Visão geral — o que você vai criar
Um único **Projeto** no EasyPanel com **5 serviços**:

| # | Serviço | Tipo no EasyPanel | Para quê |
|---|---------|-------------------|----------|
| 1 | `postgres` | Template **Postgres** | dados relacionais (`vtt_core`) |
| 2 | `mongo` | Template **MongoDB** | fichas/chat (`vtt_sheets`, `chat_logs`) |
| 3 | `redis` | Template **Redis** | sessão/refresh tokens, presença, estado do tabuleiro |
| 4 | `backend` | **App** (GitHub + Dockerfile) | API Fastify + WebSocket (porta 3333) |
| 5 | `frontend` | **App** (GitHub + Dockerfile) | SPA React/Vite servida por nginx (porta 80) |

Os 3 bancos são "1 clique". Os 2 apps usam os `Dockerfile` que já existem no repositório.

---

## Passo 0 — Subir o código para o GitHub
Na raiz do projeto (`C:\Users\Vinicius\Desktop\rpg`):

```powershell
git init
git add .
git commit -m "VTT - plataforma completa"
git branch -M main
git remote add origin https://github.com/<seu-usuario>/<seu-repo>.git
git push -u origin main
```

> O `.gitignore` já exclui `node_modules/`, `dist/`, `.env`, `.dev-db/` (binários dos bancos locais) e `uploads/`. Confirme que **nenhum `.env` com segredos** foi commitado.

---

## Passo 1 — Criar o Projeto no EasyPanel
EasyPanel → **Create Project** → nome `vtt` (exemplo).

## Passo 2 — Criar os bancos (faça PRIMEIRO, para ter as URLs)
Para cada um: dentro do projeto → **+ Service** → **Templates** → escolha o banco.

### 2.1 Postgres
- Service name: `postgres`
- Defina **Database** = `vtt_core` e uma **senha** forte.
- Após criar, abra o serviço → aba **Credentials/Connection** e copie a **Connection URL (interna)**. Algo como:
  `postgresql://postgres:SENHA@vtt_postgres:5432/vtt_core`
  (o host interno costuma ser `<projeto>_<serviço>`, ex.: `vtt_postgres`.)

### 2.2 MongoDB
- Service name: `mongo`
- Após criar, copie a **Connection URL (interna)**, ex.:
  `mongodb://mongo:SENHA@vtt_mongo:27017/?authSource=admin`

### 2.3 Redis
- Service name: `redis`
- Copie a **Connection URL (interna)**, ex.:
  `redis://default:SENHA@vtt_redis:6379`

> **Importante:** use sempre as URLs **internas** que o painel mostra. Os serviços do mesmo projeto se enxergam pela rede interna do Docker; não exponha os bancos à internet.

## Passo 3 — App do Backend
Projeto → **+ Service** → **App** → name `backend`.

**Source (GitHub):**
- Conecte sua conta GitHub e selecione o repositório.
- Branch: `main`
- **Build Path / Path: `/backend`**  ← essencial (monorepo). É a pasta que vira o contexto de build.

**Build:**
- Método: **Dockerfile**
- Dockerfile path: `Dockerfile` (relativo ao `/backend`)

**Environment (variáveis):**
```
NODE_ENV=production
PORT=3333
DATABASE_URL=postgresql://postgres:SENHA@vtt_postgres:5432/vtt_core
MONGO_URL=mongodb://mongo:SENHA@vtt_mongo:27017/?authSource=admin
MONGO_DB=vtt_sheets
REDIS_URL=redis://default:SENHA@vtt_redis:6379
JWT_ACCESS_SECRET=<gere-uma-string-aleatoria-longa>
JWT_REFRESH_SECRET=<gere-outra-string-aleatoria-longa>
FRONTEND_ORIGIN=https://<dominio-do-frontend>
PUBLIC_BASE_URL=https://<dominio-do-backend>
STORAGE_DRIVER=local
```
> `JWT_ACCESS_SECRET` e `JWT_REFRESH_SECRET` são obrigatórios e diferentes entre si; com `NODE_ENV=production` o backend não sobe sem eles. Gere cada um com `openssl rand -base64 48` (32 caracteres ou mais).

> Não defina `PGSSL`. A rede interna do EasyPanel não usa SSL (o código só liga SSL se `PGSSL=true`).

**Porta:** configure a porta do app para **3333**.

**Domínio:** aba **Domains** → adicione um domínio/subdomínio (ex.: `api.seudominio.com`) → ative **HTTPS** (Let's Encrypt). Aponte o DNS (registro A) para o IP da VPS.

**Volume (uploads de mapa):** o container é efêmero — para os mapas enviados sobreviverem a redeploys, adicione um **Volume/Mount**: caminho do container `/app/uploads`. *(Alternativa: usar Cloudflare R2/S3 — veja o fim do guia.)*

Clique em **Deploy**. As **migrações do banco rodam automaticamente** no start (o `Dockerfile` executa `migrate` antes do servidor).

## Passo 4 — App do Frontend
Projeto → **+ Service** → **App** → name `frontend`.

**Source (GitHub):** mesmo repo, branch `main`, **Path: `/frontend`**.

**Build:** Dockerfile, path `Dockerfile`.

**Environment:**
```
VITE_API_BASE=https://<dominio-do-backend>
```
> O EasyPanel passa as variáveis de ambiente como **build args** do Docker; o `Dockerfile` do frontend lê `VITE_API_BASE` em tempo de build (o Vite "assa" essa URL no bundle). Se mudar o domínio do backend depois, **refaça o deploy** do frontend.

**Porta:** **80** (nginx).

**Domínio:** adicione (ex.: `app.seudominio.com` ou `vtt.seudominio.com`) com HTTPS.

Clique em **Deploy**.

## Passo 5 — Validar
1. Acesse `https://<dominio-do-frontend>`.
2. Cadastre um usuário, crie uma campanha, abra o tabuleiro.
3. Teste chat (`/r 2d6+1`), tokens, e o upload de mapa (botão "Enviar mapa").

---

## Ordem importa
Crie **bancos → backend → frontend**. O backend precisa das URLs dos bancos; o frontend precisa do domínio do backend (build arg).

## CORS / WebSocket
- `FRONTEND_ORIGIN` deve ser **exatamente** a URL pública do frontend (com `https://`).
- O proxy do EasyPanel (Traefik) suporta WebSocket automaticamente — o Socket.IO funciona sem config extra.

## Redeploys automáticos (opcional)
No serviço (backend/frontend) → ative **Auto Deploy** (webhook do GitHub). A cada `git push` na `main`, o EasyPanel reconstrói e publica.

## Storage em nuvem (opcional, recomendado para produção séria)
Em vez do volume local, use **Cloudflare R2** (ou S3). No backend, troque as envs:
```
STORAGE_DRIVER=s3
S3_BUCKET=seu-bucket
S3_REGION=auto
S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_PUBLIC_BASE_URL=https://cdn.seudominio.com
```
Assim os mapas (WebP) vão direto para o bucket e o tabuleiro recebe só a URL pública.

## Checklist rápido de variáveis
- Backend: `DATABASE_URL`, `MONGO_URL`, `MONGO_DB`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_ORIGIN`, `PUBLIC_BASE_URL`, `STORAGE_DRIVER`, `PORT=3333`.
- Frontend: `VITE_API_BASE`.
