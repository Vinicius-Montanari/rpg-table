## Critérios de Aceitação e Validação (Foco em Automação)

### 1. Testes de Integração e Conexão (Vitest / Jest)
- O Claude deve criar um arquivo de teste usando um cliente WebSocket simulado (`socket.io-client` ou `ws`).
- **Cenário Erro 1 (Sem Token):** Tentar conectar ao WebSocket sem passar o cabeçalho/query de autenticação deve resultar em rejeição imediata da conexão (Erro 401/Unauthorized).
- **Cenário Erro 2 (Token Inválido):** Tentar conectar com um JWT expirado ou malformado deve resultar em rejeição da conexão.
- **Cenário Sucesso:** Conectar passando um JWT válido de um usuário cadastrado deve estabelecer a conexão com sucesso e manter o socket aberto.

### 2. Validação de Escopo de Sala (Rooms)
- **Teste de Isolamento:** O script de teste deve conectar dois clientes diferentes em duas campanhas diferentes (Cliente A na Campanha 1, Cliente B na Campanha 2). 
- Quando o Cliente A disparar um evento qualquer, o servidor **não pode** replicar esse evento para o Cliente B.
- **Validação no Redis:** O teste deve validar programaticamente que, ao dar `join_campaign`, o ID do usuário foi inserido no Set do Redis correspondente àquela campanha (`campaign:XYZ:online_users`). Ao desconectar, o ID deve sumir do Redis.