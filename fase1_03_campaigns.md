# Especificação Técnica: Módulo de Campanhas e Permissões (Mesas de Jogo)

## Objetivo
Criar o CRUD de Campanhas (mesas de RPG) e gerenciar quem é o Mestre (Dungeon Master) e quem é o Jogador (Player) dentro de cada mesa.

## Regras de Negócio
- Qualquer usuário logado pode criar uma Campanha. Quem cria se torna automaticamente o `GM` (Game Master) daquela mesa.
- Uma Campanha gera um `invite_code` único (ex: string aleatória de 8 caracteres) para que outros usuários possam entrar nela.
- Um usuário não pode entrar na mesma campanha duas vezes.
- Apenas o `GM` pode deletar a campanha ou alterar suas configurações (nome, imagem de capa).

## Modelagem do Banco (PostgreSQL)
Tabela `campaigns`:
- `id`: UUID (Primary Key)
- `name`: VARCHAR(150), not null
- `description`: TEXT
- `invite_code`: VARCHAR(10), unique, not null
- `creator_id`: UUID (Foreign Key para `users.id`)
- `created_at`: Timestamp

Tabela de Junção/Vínculo `campaign_members`:
- `id`: UUID (Primary Key)
- `campaign_id`: UUID (Foreign Key)
- `user_id`: UUID (Foreign Key)
- `role`: ENUM ('GM', 'PLAYER'), default 'PLAYER'
- `joined_at`: Timestamp
- ÍNDICE ÚNICO composto por (`campaign_id`, `user_id`)

## Tarefas para o Claude Code
1. Criar as migrações/models para `campaigns` e `campaign_members`.
2. Criar a rota protegida `POST /api/campaigns` (Cria a mesa, gera o código de convite automático e insere o criador como `GM` na tabela de membros).
3. Criar a rota protegida `GET /api/campaigns` (Lista todas as campanhas que o usuário logado participa, diferenciando se ele é GM ou Player).
4. Criar a rota protegida `POST /api/campaigns/join` (Recebe o `invite_code` no corpo, busca a campanha e adiciona o usuário logado como `PLAYER`).
5. Criar a rota protegida `DELETE /api/campaigns/:id` (Verifica se o usuário logado é o `GM` daquela campanha específica antes de permitir a exclusão). Além de apagar do Postgres (cascade nos membros), essa rota deve disparar rotinas para deletar os registros dessa campanha no MongoDB (coleções `chat_logs` e `character_sheets`) e limpar a respectiva sala no Redis, evitando dados órfãos.

## Critérios de Aceitação e Validação
- O `invite_code` deve ser gerado de forma que não colida.
- Se um usuário tentar usar o `DELETE` em uma campanha onde ele é apenas `PLAYER`, o sistema deve retornar `403 Forbidden`.
- Ao deletar uma campanha, todos os registros correspondentes em `campaign_members` devem ser apagados (Cascade).