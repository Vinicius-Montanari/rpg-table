# Especificação Técnica: O Tabuleiro Virtual (Grid), Tokens e Estado Sincronizado

## Objetivo
Implementar o motor de renderização do tabuleiro (Canvas), a sobreposição do Grid matemático (quadrados), a manipulação/movimentação de tokens em tempo real e uma camada básica de Névoa de Guerra (Fog of War) manipulável pelo Mestre.

## Stack Tecnológica Recomendada para esta Fase
- **Frontend:** HTML5 Canvas (puro ou via PixiJS) integrado ao React/Vue.
- **Gerenciador de Estado:** Zustand ou Signals (para atualizar a posição dos tokens sem re-renderizar a árvore inteira do React).

## Regras de Negócio
- **Upload do Mapa:** O mestre define uma imagem de fundo para a mesa. O backend deve associar a URL dessa imagem ao estado da campanha.
- **O Grid:** O sistema deve calcular e desenhar linhas de grid (quadrados de ex: 50x50 pixels) dinamicamente sobre o mapa. O mestre pode ligar/desligar o grid ou mudar o tamanho dele.
- **Tokens (Personagens/Monstros):**
  - Um token possui: ID único, Nome, URL da Imagem, Posição Atual (Coordenadas X, Y da célula do grid) e Tamanho (ex: 1x1 quadrado, 2x2 quadrados).
  - **Jogadores** só podem mover os tokens que pertencem aos seus respectivos personagens.
  - O **Mestre (GM)** pode mover QUALQUER token no mapa (incluindo monstros). O GM também deve poder inserir e remover tokens da mesa disparando eventos WebSocket `add_token` e `remove_token`, que atualizarão a lista de tokens do Redis.
- **Movimentação (Snap-to-Grid):** Ao arrastar e soltar um token, ele deve "encaixar" automaticamente no quadrado do grid mais próximo.
- **Névoa de Guerra Básica:** Uma camada preta semi-transparente para o GM, mas 100% opaca para os jogadores. O GM possui uma ferramenta de "borracha/pincel" para revelar áreas do mapa.

## Arquitetura de Dados (Estado no Redis / MongoDB)
Estado da Sala do Tabuleiro (`campaign_board:${campaignId}`):
(O estado do tabuleiro vive em tempo real no Redis. No entanto, crie um mecanismo/Worker que salve periodicamente esse estado JSON em uma coleção do MongoDB chamada `campaign_boards`, garantindo persistência caso o Redis reinicie.)
```json
{
  "mapUrl": "[https://storage.com/mapa1.jpg](https://storage.com/mapa1.jpg)",
  "grid": { "enabled": true, "size": 50, "color": "#cccccc" },
  "fogOfWarRevealed": [],
  "tokens": [
    { "id": "token-1", "name": "Guerreiro", "imageUrl": "...", "x": 4, "y": 12, "ownerId": "user-uuid" },
    { "id": "token-2", "name": "Orc", "imageUrl": "...", "x": 5, "y": 13, "ownerId": "gm-uuid" }
  ]
}
Tarefas para o Claude Code
1. Engine do Tabuleiro (Frontend Canvas)
Criar um componente de Canvas que renderize a imagem de fundo (mapa) mantendo o aspecto original.

Implementar controles de Zoom (Scroll do mouse) e Pan (Arrastar o mapa segurando o botão do meio do mouse ou a barra de espaço).

Renderizar as linhas do Grid por cima do mapa com base nas configurações de size (tamanho do quadrado).

2. Lógica e Movimentação de Tokens
Renderizar os tokens nas suas respectivas coordenadas de Grid (Multiplicando a coordenada do grid x, y pelo grid.size).

Implementar eventos de mouse/touch (mousedown, mousemove, mouseup) para arrastar o token.

Calcular a lógica de Snap-to-Grid: ao soltar o token, arredondar a posição física em pixels para a célula correspondente mais próxima.

Ao finalizar o movimento, disparar o evento de WebSocket move_token para o backend com o payload: { tokenId: "...", x: novoX, y: novoY }.

3. Sincronização no Backend
Escutar o evento move_token.

Validar se o usuário que enviou o evento tem permissão para mover aquele token (user_id == token.ownerId ou se o usuário é o GM da campanha).

Se válido, atualizar o estado do tabuleiro no cache (Redis) e fazer o broadcast do evento token_moved para todos os outros jogadores conectados na sala.

4. Névoa de Guerra (Fog of War)
Criar uma segunda camada de Canvas (Offscreen ou sobreposta) preenchida de preto.

Implementar a função onde o GM, ao arrastar o mouse com a ferramenta de revelação, desenha com globalCompositeOperation = 'destination-out' para "abrir buracos" na camada preta, revelando o mapa por baixo. A borracha deve salvar as posições (paths/vetores) reveladas no backend via evento `update_fog`. Atualize o estado do Redis/Mongo com a propriedade `fogOfWarRevealed: []` (array de coordenadas reveladas).

Sincronizar o estado dos caminhos revelados via WebSocket para os jogadores.

Critérios de Aceitação e Validação (Foco em Automação e Performance)
1. Testes de Permissão de Movimento (Integração)
O Claude deve expandir os testes de WebSocket criados na Fase 2 para validar as regras do Tabuleiro:

Cenário Erro (Jogador movendo monstro): O Jogador A tenta enviar o evento move_token para o "Token do Orc" (propriedade do GM). O backend deve ignorar o evento, não atualizar o Redis e enviar um aviso de erro para o Jogador A.

Cenário Sucesso (Mestre movendo tudo): O GM envia o evento move_token para o token do Jogador A. O backend deve aceitar, atualizar o Redis e propagar para a sala.

2. Testes de Stress e Latência de Movimento
Como o movimento gera muitos eventos por segundo se enviado em tempo real (durante o arrasto):

O Claude deve implementar um mecanismo de Debounce ou Throttling no frontend para que o evento de WebSocket só seja disparado quando o jogador soltar o token (mouseup), ou limitar a taxa de envio para no máximo 20ms durante o arrasto, evitando gargalo no servidor.

Criar um script de teste que simula 5 jogadores enviando atualizações de posição de token simultaneamente 30 vezes por segundo. O uso de CPU do backend não pode passar de 15% em ambiente de desenvolvimento.

3. Validação Geométrica (Snap-to-Grid)
Criar um teste unitário puro para a função matemática de Snap. Se o quadrado do grid é 50px e o token foi solto na posição física X=73, Y=112, a função deve retornar obrigatoriamente a célula do grid X=1, Y=2 (posição física exata 50px, 100px).