# Especificação Técnica: Autenticação JWT e Usuários

## Objetivo
Implementar o fluxo completo de cadastro, login e proteção de rotas utilizando JWT (JSON Web Tokens) com suporte a Refresh Tokens armazenados no Redis.

## Regras de Negócio
- O e-mail deve ser único no sistema.
- A senha deve ser criptografada no banco de dados usando `bcrypt` ou `argon2`.
- O Access Token deve expirar em 15 minutos.
- O Refresh Token deve expirar em 7 dias e ser armazenado no Redis associado ao ID do usuário.

## Modelagem do Banco (PostgreSQL)
Tabela `users`:
- `id`: UUID (Primary Key)
- `username`: VARCHAR(50), unique, not null (Necessário para a busca do sussurro no chat)
- `name`: VARCHAR(100), not null
- `email`: VARCHAR(255), unique, not null
- `password_hash`: VARCHAR(255), not null
- `created_at`: Timestamp
- `updated_at`: Timestamp

## Tarefas para o Claude Code
1. Criar a migração/model da tabela `users` no PostgreSQL (usar Prisma, TypeORM ou SQL puro via driver, escolha a melhor convenção).
2. Criar a rota `POST /api/auth/register` (Validação de campos: nome, e-mail válido, senha forte).
3. Criar a rota `POST /api/auth/login` (Verificar credenciais, gerar Access Token e Refresh Token, salvar o refresh no Redis).
4. Criar a rota `POST /api/auth/refresh` (Validar o refresh token contra o Redis e gerar novo par de tokens).
5. Criar um Middleware de Autenticação (`preHandler` no Fastify) que valida o Bearer Token no Header das requisições.
6. Criar uma rota de teste `GET /api/users/me` protegida pelo middleware para retornar os dados do usuário logado.

## Critérios de Aceitação e Validação
- Tentar registrar o mesmo e-mail duas vezes deve retornar erro `400 Bad Request`.
- Fazer login com senha errada deve retornar `401 Unauthorized`.
- Acessar `/api/users/me` sem token ou com token expirado deve retornar `401`.
- Passar o token correto no Header deve retornar os dados do usuário (omitindo o hash da senha).