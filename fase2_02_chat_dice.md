# Especificação Técnica: Sistema de Chat em Tempo Real e Interpretador de Dados (Dice Parser)

## Objetivo
Criar o sistema de mensageria das mesas de RPG, incluindo chat de texto comum, sussurros (mensagens privadas) e o motor matemático para rolagens de dados através de comandos de texto (ex: `/r 2d20+5`).

## Regras de Negócio
- **Mensagem Pública:** Enviada para todos os usuários conectados na mesma sala de campanha.
- **Sussurro (`/w username`):** Enviada apenas para o usuário com o *username* especificado e para o Mestre da mesa (GM).
- **Rolagem de Dados (`/r XdY+Z` ou `/roll`):** O sistema deve interceptar a string, calcular o resultado de forma aleatória e segura no backend, e enviar o resultado formatado para a sala.
- Todas as mensagens do chat devem ser salvas temporariamente em cache ou persistidas para que, se um jogador atualizar a página, ele veja o histórico recente (últimas 50 mensagens).

## Formato do Comando de Dados
O interpretador (Parser) deve entender a regex padrão de RPG: `^/r(oll)?\s+(\d+)d(\d+)(?:([-+]\d+))?$`
- Exemplo: `/r 2d20+5` -> Roda 2 dados de 20 faces, soma os resultados e adiciona 5.
- Exemplo: `/r 1d6-2` -> Roda 1 dado de 6 faces, subtrai 2 do resultado.

## Tarefas para o Claude Code
1. Criar o handler de eventos para o evento de socket `send_message`.
2. Desenvolver a lógica do **Dice Parser** no backend:
   - Extrair a quantidade de dados, faces e o modificador usando Expressões Regulares (Regex).
   - Gerar os números aleatórios usando uma função criptograficamente segura (`crypto.getRandomValues` ou similar do Node.js).
   - Montar um objeto de resposta detalhado (ex: `{ total: 25, rolls: [12, 8], modifier: 5, formula: "2d20+5" }`).
3. Criar a lógica de rotas/comandos do chat:
   - Se a mensagem começar com `/r `, processar como dado e emitir o evento `dice_result` para a sala.
   - Se começar com `/w [usuario] `, processar como sussurro e emitir `whisper_message` apenas para o destinatário e para o GM da sala.
   - Caso contrário, emitir `chat_message` normal para toda a sala.
4. Implementar a persistência do histórico do chat no banco de dados (pode ser uma coleção simples no MongoDB como `chat_logs` indexada por `campaign_id`).

## Critérios de Aceitação e Validação (Foco em Automação)

### 1. Testes Unitários do Dice Parser (Isolados de Banco/Redes)
O Claude deve isolar a função do interpretador de dados em um módulo puro e criar uma suíte de testes de unidade cobrindo:
- **Entradas Válidas (Regex):** - `/r 1d20` (deve retornar resultado entre 1 e 20, sem modificador).
  - `/roll 3d6+5` (deve retornar array com 3 rolagens, modificador 5, e o total correto).
  - `/r 2d10-2` (deve aceitar modificadores negativos).
- **Entradas Inválidas (Tratamento de Erros):**
  - `/r 0d20` (deve rejeitar, não existe rolar zero dados).
  - `/r 1d0` (deve rejeitar, não existe dado de zero faces).
  - `/r 99999d20` (deve rejeitar/limitar para evitar estouro de memória/CPU).
- **Criptografia:** Garantir que o parser está utilizando o módulo `crypto` nativo do Node para aleatoriedade real, e não `Math.random()`.

### 2. Testes de Integração do Chat (Fluxo de Mensageria)
Usando múltiplos clientes conectados via script de teste:
- **Broadcast:** Enviar uma mensagem normal e validar que todos os clientes na mesma sala receberam o evento exatamente com o mesmo payload.
- **Privacidade do Sussurro (Whisper):** O Cliente A (Jogador) envia um sussurro para o Cliente B (Jogador). O script de teste deve validar que:
  - O Cliente B recebeu a mensagem.
  - O Cliente C (Mestre/GM) **também** recebeu a mensagem.
  - O Cliente D (Outro jogador na sala) **não** recebeu a mensagem (o evento não foi enviado para o socket dele).
- **Persistência de Histórico:** O teste deve simular o envio de 5 mensagens, desconectar um cliente, conectá-lo novamente na mesma sala, e validar se ele recebe o array das últimas mensagens vindas do MongoDB.