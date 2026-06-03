# Especificação Técnica: Design System, Otimização de UI/UX e Infraestrutura de Deploy

## Objetivo
Unificar a interface gráfica do usuário (UI) usando um design system focado em imersão (Tema Dark), otimizar a renderização do Canvas para performance de produção e configurar a esteira de deploy automático (CI/CD) para servidores em nuvem.

## Diretrizes de UI/UX (O "Visual RPG")
- **Paleta de Cores:** Fundo ultra-escuro (Slate-900 / Zinc-950), superfícies de modais em cinza grafite (Zinc-800), textos de alta legibilidade (Zinc-200) e cores de destaque cirúrgicas (ex: Roxo-amassado ou Vermelho-crítico para botões e seleções).
- **Layout de Tela Única (VTT Dashboard):** - Central: O Canvas do Tabuleiro Virtual (ocupa o maior espaço).
  - Lateral Esquerda: Lista de Jogadores online, Notas do Mestre e Botões de Ferramentas (Pincel, Régua, Mão).
  - Lateral Direita: Aba colapsável dividida entre Chat/Rolagens e Fichas de Personagem.

---

## Tarefas para o Claude Code

### 1. Refatoração Visual com Tailwind CSS (Frontend)
- Criar layouts fluidos e responsivos usando `Grid` e `Flexbox` do Tailwind para garantir que a interface não quebre em diferentes resoluções de monitor.
- Implementar menus de contexto customizados (Menu que abre ao clicar com o **botão direito** no Canvas ou em cima de um Token).
- Adicionar transições suaves (`transition-all duration-200`) em modais, abertura de chat e hover de botões.

### 2. Otimização de Performance do Canvas (Anti-Lag)
- Implementar o padrão **RequestAnimationFrame (rAF)** para gerenciar o loop de renderização do Canvas, garantindo cravados 60 FPS.
- Desativar a renderização do grid/mapa quando o usuário não estiver mexendo na tela (Renderização sob demanda/Lazy Rendering), reduzindo drasticamente o consumo de bateria/CPU do notebook dos jogadores.
- Implementar compressão automatizada no upload de imagens de mapas para o backend (converter `.png`/`.jpg` pesados para `.webp` usando a biblioteca `sharp` no Node.js antes de salvar).

### 3. Containerização e Variáveis de Ambiente para Produção
- Criar arquivos `Dockerfile` otimizados para o Backend e para o Frontend (usando multi-stage build para deixar as imagens leves).
- Ajustar as conexões de banco de dados e WebSockets para ler as URLs dinamicamente de variáveis de ambiente (`process.env.DATABASE_URL`, `process.env.REDIS_URL`, etc.).

### 4. Scripts de Deploy (Configuração de Infraestrutura)
- Criar a configuração de deploy automatizado para plataformas modernas como **Railway**, **Render**, **Fly.io** ou **AWS/DigitalOcean**.
- Configurar o CORS no Fastify/Express para aceitar conexões apenas do domínio oficial do seu frontend em produção.

---

## Critérios de Aceitação e Validação (Foco em Produção e Qualidade)

### 1. Teste de Vazamento de Memória (Memory Leak) no Frontend
- O Claude deve garantir que, ao fechar e abrir uma ficha de personagem ou ao mudar de mapa 20 vezes seguidas, os event listeners do WebSocket e do Canvas sejam devidamente limpos (`removeEventListener` ou desmontagem de hooks do React).
- O consumo de memória RAM do navegador não pode escalar indefinidamente durante uma sessão de 10 minutos simulada.

### 2. Validação de Build de Produção
- O comando `npm run build` tanto no backend quanto no frontend deve rodar e compilar sem erros de tipagem do TypeScript ou avisos de código morto.
- A imagem Docker gerada para o backend não deve passar de **200MB** (usando imagem base `node:alpine` ou `distroless`).

### 3. Teste de Carga de Upload de Arquivos
- Enviar um mapa de 15MB pelo painel do mestre. 
- O backend deve:
  1. Interceptar o arquivo usando Multer + AWS SDK (S3) nativo.
  2. Validar o tamanho e rejeitar se passar do limite definido (ex: max 20MB).
  3. Comprimir para WebP.
  4. Subir os assets diretamente para um Bucket S3 ou compatível (ex: Cloudflare R2), expondo apenas a URL da imagem de volta para o estado do MongoDB.
  5. Atualizar o tabuleiro dos jogadores em menos de 3 segundos no ambiente de staging/produção com a nova URL do S3.