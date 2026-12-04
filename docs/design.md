# Design da interface

Tema único, escuro. As cores ficam como tokens HSL em `frontend/src/index.css` e chegam ao
Tailwind pelo bloco `@theme inline`. Os componentes de `frontend/src/components/ui/` são do
[shadcn/ui](https://ui.shadcn.com) (Radix por baixo), com ícones do Phosphor.

## Regras

O `npm run check:design` (em `frontend/`) falha quando alguma destas regras é quebrada. Elas
estão em `frontend/scripts/design-rules.mjs`, com testes ao lado.

| Regra | O que proíbe |
| --- | --- |
| `uppercase` | Texto todo em maiúsculas, por classe ou por CSS. |
| `tracking` | `tracking-wider` e `tracking-widest`. |
| `emoji` | Emoji e símbolos decorativos no meio da interface; use ícones do Phosphor. |
| `font-display` | A fonte de título fora de `h1`, dos títulos de diálogo e de elementos com `data-brand`. |
| `hex-surface` | Fundo com cor cravada (`bg-[#...]`); use um token. |
| `grid-cols` | Grades de 6 a 12 colunas em `lg` e `xl`. |
| `font-num` | `index.css` precisa definir `.font-num` com `tabular-nums`, para números alinhados. |

## Cores

| Token | Uso |
| --- | --- |
| `background`, `card`, `popover` | Fundo da página, cartões e menus flutuantes. |
| `primary` | Ação principal, foco e seleção. |
| `muted`, `secondary`, `accent` | Superfícies secundárias e hover de item de menu. |
| `destructive`, `success`, `warning`, `info` | Estados. |
| `sidebar-*` | A barra lateral do painel. |
