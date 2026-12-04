# Documento de Requisitos Funcionais: Plataforma VTT (Virtual Tabletop)

Este documento contém exclusivamente a lista de funções, recursos e regras de negócio que a plataforma de RPG de mesa deve possuir. Ele serve como especificação de escopo fechado para o desenvolvimento do sistema.

---

## 🔐 1. Módulo de Usuários e Autenticação

- **RF01 - Cadastro de Usuários:** O sistema deve permitir que novos usuários se cadastrem fornecendo Nome, E-mail único e Senha.
- **RF02 - Login Seguro:** O sistema deve autenticar usuários cadastrados via credenciais (E-mail e Senha) e emitir tokens de acesso.
- **RF03 - Renovação de Sessão (Refresh Token):** O sistema deve renovar a sessão do usuário de forma transparente sem deslogá-lo durante o jogo.
- **RF04 - Identidade do Usuário (Me):** O sistema deve expor os dados do perfil do usuário atualmente logado para a interface.

---

## 🎲 2. Módulo de Campanhas e Controle de Mesas

- **RF05 - Criação de Campanhas:** Qualquer usuário autenticado pode criar uma nova campanha (Mesa de Jogo) definindo Nome e Descrição opcional.
- **RF06 - Atribuição de Papéis (Roles):** O criador da campanha é automaticamente marcado como Mestre (GM). Usuários que entram posteriormente são marcados como Jogadores (Players).
- **RF07 - Sistema de Convites:** O sistema deve gerar um código de convite alfanumérico único para cada campanha.
- **RF08 - Entrada na Campanha via Código:** Um usuário pode entrar em uma campanha existente inserindo o código de convite gerado pelo Mestre.
- **RF09 - Exclusão de Campanha:** Apenas o Mestre (GM) tem o poder de deletar a campanha. A exclusão remove todos os membros vinculados a ela.
- **RF10 - Listagem de Campanhas:** O usuário deve visualizar todas as campanhas em que participa, com a indicação clara se ele é o Mestre ou um Jogador.

---

## 💬 3. Módulo de Chat e Interpretador de Dados (Dice Parser)

- **RF11 - Isolamento por Salas:** As mensagens e eventos de chat de uma campanha só podem ser vistos por usuários que pertencem àquela campanha específica.
- **RF12 - Mensagens Públicas:** O sistema deve permitir o envio de mensagens de texto simples visíveis para todos os membros da sala em tempo real.
- **RF13 - Histórico de Chat:** Ao entrar em uma sala, o usuário deve receber automaticamente as últimas 50 mensagens enviadas no chat para contexto.
- **RF14 - Sussurro / Mensagem Privada (`/w`):** O usuário pode enviar uma mensagem direcionada usando o comando `/w [nome_do_usuario] [mensagem]`. Apenas o destinatário e o Mestre da mesa podem ler a mensagem.
- **RF15 - Rolagem de Dados Via Comando (`/r` ou `/roll`):** O sistema deve interceptar mensagens que começam com `/r XdY+Z` (onde X = quantidade de dados, Y = faces do dado, Z = modificador opcional), calcular o resultado aleatório no servidor e exibir o total e as rolagens individuais no chat.
- **RF16 - Bloqueio de Valores Abusivos:** O interpretador de dados deve rejeitar rolagens com zero dados, zero faces ou números abusivos que possam travar o servidor (limite máximo de 100 dados por rolagem).

---

## 🗺️ 4. Módulo do Tabuleiro Virtual (Grid)

- **RF17 - Upload de Mapa de Fundo:** O Mestre pode fazer o upload de uma imagem para servir como cenário/mapa da mesa de jogo.
- **RF18 - Controles de Navegação (Zoom e Pan):** O usuário pode dar zoom (aproximar/afastar) e pan (arrastar e mover a câmera pelo mapa) de forma fluida.
- **RF19 - Sobreposição de Grid:** O sistema deve desenhar uma malha de linhas quadradas sobreposta ao mapa. O mestre pode ativar/desativar a visualização e alterar o tamanho dos quadrados em pixels.
- **RF20 - Criação de Tokens:** O Mestre pode adicionar imagens circulares (tokens/miniaturas) no tabuleiro para representar personagens e monstros.
- **RF21 - Movimentação de Tokens com Snap-to-Grid:** Os usuários podem arrastar e soltar seus respectivos tokens pelo mapa. Ao soltar o token, o sistema deve alinhar (dar *snap*) o token automaticamente ao quadrado do grid mais próximo.
- **RF22 - Sincronização de Posição:** A movimentação de um token deve ser replicada instantaneamente na tela de todos os jogadores na mesma sala.
- **RF23 - Restrição de Movimento:** Um jogador comum só pode mover os tokens que pertencem ao seu personagem. O Mestre (GM) pode mover qualquer token do tabuleiro.
- **RF24 - Névoa de Guerra Básica (Fog of War):** O mapa deve possuir uma camada preta opaca para cobrir áreas escondidas. O Mestre possui uma ferramenta de pincel/borracha para apagar partes dessa camada preta, revelando o mapa em tempo real para os jogadores.

---

## 📝 5. Módulo de Fichas Dinâmicas de Personagem

- **RF25 - Criação de Fichas:** O mestre ou o jogador dono da vaga podem criar fichas de personagem dentro da campanha.
- **RF26 - Estrutura de Atributos Flexível:** A ficha deve suportar campos numéricos customizáveis (Força, Destreza, Pontos de Vida, etc.) em formato JSON para aceitar diferentes sistemas de RPG.
- **RF27 - Restrição de Edição de Ficha:** Apenas o jogador dono do personagem e o Mestre podem alterar os valores e campos da ficha.
- **RF28 - Vinculação Token-Ficha:** Um token no tabuleiro pode ser associado a uma ficha de personagem. Ao dar dois cliques no token, a respectiva ficha deve abrir na tela.
- **RF29 - Rolagem Direta pela Ficha (Click-to-Roll):** Ao clicar em um atributo ou perícia dentro da interface da ficha, o sistema deve disparar automaticamente o comando de rolagem correspondente (ex: `/roll 1d20+Modificador`) no chat da mesa.
- **RF30 - Sincronização de Status com o Token:** Quando o valor de Pontos de Vida (HP) for alterado dentro da ficha, o token correspondente no tabuleiro deve atualizar instantaneamente uma barra visual de vida acima dele.