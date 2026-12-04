# Especificação Técnica: Setup do Ambiente e Infraestrutura

## Objetivo
Configurar a estrutura base do projeto (Monorepo ou pastas separadas para Backend e Frontend), configurar o Docker para os bancos de dados e inicializar os servidores com TypeScript.

## Stack Tecnológica
- Backend: Node.js, TypeScript, Fastify (ou Express, se preferir)
- Banco de Dados: PostgreSQL (dados relacionais) e MongoDB (fichas/JSON flexível)
- Cache/State: Redis

## Tarefas para o Claude Code

### 1. Estrutura de Pastas
Criar a seguinte estrutura na raiz do projeto:
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   └── server.ts
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml
└── .env.example

### 2. Docker Compose
Criar um arquivo `docker-compose.yml` contendo:
- PostgreSQL (Porta 5432) com um banco chamado `vtt_core`
- MongoDB (Porta 27017) com um banco chamado `vtt_sheets`
- Redis (Porta 6379) para controle de sessão/WebSockets posterior

### 3. Setup do Backend
- Inicializar o projeto Node.js com TypeScript no diretório `/backend`.
- Instalar as dependências necessárias: `fastify`, `dotenv`, `reflect-metadata`, `typescript`, `@types/node`, `tsx` (para desenvolvimento).
- Criar o arquivo `server.ts` inicializando o servidor na porta 3333 e testando a conexão de saúde (Healthcheck) com os bancos de dados Postgres e Mongo.

## Critérios de Aceitação e Validação
- O comando `docker compose up -d` deve subir os três serviços sem erros.
- O comando `npm run dev` no backend deve iniciar o servidor com sucesso.
- Um GET para `http://localhost:3333/health` deve retornar `{ status: "ok", database: "connected" }`.