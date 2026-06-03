# Especificação Técnica: Motor de Fichas Dinâmicas e Integração com o Tabuleiro

## Objetivo
Implementar o sistema de fichas de personagens altamente customizáveis usando documentos estruturados em JSON no MongoDB, permitindo a criação de campos reativos que disparam rolagens automatizadas no chat e vinculação direta com os tokens do tabuleiro (Fase 3).

## Arquitetura de Dados (MongoDB)
Coleção `character_sheets`:
Cada documento representa a ficha de um personagem. A estrutura deve ser genérica para aceitar qualquer sistema de regras através do objeto `data`.
```json
{
  "_id": "character-uuid",
  "campaignId": "campaign-uuid",
  "ownerId": "user-uuid",
  "name": "Aragorn",
  "system": "DND_5E", 
  "attributes": {
    "forca": { "value": 16, "modifier": 3 },
    "destreza": { "value": 14, "modifier": 2 }
  },
  "derivedStats": {
    "hp": { "current": 45, "max": 45 },
    "ac": 16
  },
  "inventory": [],
  "customData": {} 
}
Regras de Negócio
Propriedade: Apenas o dono do personagem (Jogador) e o Mestre da campanha (GM) podem editar os valores da ficha. Outros jogadores não podem nem abrir a ficha (a menos que seja configurada como pública).

Cliques Reativos (Click-to-Roll): Ao clicar em um atributo ou perícia na interface da ficha, o sistema deve capturar o modificador automaticamente e disparar um comando de rolagem (/roll 1d20+Modificador) direto no chat da Fase 2.

Vínculo Token-Ficha: - Todo token de personagem no tabuleiro deve possuir uma propriedade opcional characterSheetId.

Ao dar dois cliques (Double Click) em um token no Canvas que possua esse vínculo, a interface da ficha correspondente deve ser aberta como um modal ou aba lateral.

Sincronização de Status Rápido: Alterações em atributos vitais (como Pontos de Vida / HP atual) na ficha devem atualizar instantaneamente barras visuais em cima do token correspondente no tabuleiro.

Tarefas para o Claude Code
1. CRUD de Fichas (Backend - Node.js/Fastify + MongoDB)
Criar rotas protegidas por JWT:

POST /api/sheets: Cria uma ficha vazia vinculada a uma campanha. (Validar no PostgreSQL se o usuário logado é membro daquela campaignId antes de permitir a criação no MongoDB).

GET /api/sheets/:id: Retorna os dados da ficha (validar se o usuário é o dono ou o GM da mesa).

PUT /api/sheets/:id: Atualiza os dados do JSON da ficha.

Implementar validação de esquema JSON simples para garantir que campos vitais (como name e campaignId) nunca venham nulos.

2. Interface de Fichas e Click-to-Roll (Frontend)
Criar um componente de renderização dinâmica para a ficha.

Atrelar manipuladores de clique (onClick) nos campos numéricos de atributos.

Lógica do Click-to-Roll: Quando o campo de "Força" for clicado, ler o valor do modificador (ex: +3) e disparar programaticamente o evento WebSocket send_message configurado na Fase 2 com o texto /r 1d20+3.

3. Integração WebSocket (Ficha <-> Token)
Criar o evento de WebSocket update_sheet_stat no backend.

Quando o jogador alterar o HP na ficha, o backend deve salvar no MongoDB e imediatamente emitir um broadcast sheet_stat_updated para a sala.

O componente do Canvas (Fase 3) deve escutar esse evento. Se o token exibido na tela estiver vinculado àquela ficha, ele deve redesenhar uma barra de vida (verde/vermelha) logo acima da cabeça do token com a nova proporção de HP.

Critérios de Aceitação e Validação (Foco em Automação)
1. Testes de Segurança de Acesso à Ficha (Integração)
O Claude deve criar cenários de teste automatizados para validar o isolamento de dados do MongoDB:

Cenário Erro (Invasão de Ficha): O Jogador B tenta enviar uma requisição PUT /api/sheets/character-1 (que pertence ao Jogador A). O backend deve bloquear a operação e retornar erro 403 Forbidden.

Cenário Sucesso (Mestre Autoritário): O GM envia um PUT alterando o HP da ficha do Jogador A. O backend deve permitir a alteração com sucesso (GMs têm controle total sobre as fichas da sua campanha).

2. Teste de Fluxo Completo (Ficha -> Chat -> WebSocket)
Criar um script de teste de integração fim-a-fim que simula o comportamento do usuário:

Conectar um cliente via WebSocket e injetar um documento de ficha no MongoDB simulado.

Simular o gatilho de clique no atributo de "Destreza" (Modificador +2).

Validar se o servidor recebeu uma requisição de rolagem de dados e se o evento retornado no chat (dice_result) foi gerado contendo a fórmula exata "1d20+2".

3. Teste de Performance de Atualização em Massa
Como múltiplos jogadores podem sofrer dano em área (mudando o HP de várias fichas e tokens ao mesmo tempo):

Criar um teste que dispara 20 atualizações de HP por segundo em fichas diferentes.

Validar se o backend processa as escritas de forma assíncrona no MongoDB sem travar a fila de mensagens em tempo real do WebSocket (as posições dos tokens no grid não podem sofrer stuttering/engasgos durante as escritas no banco).