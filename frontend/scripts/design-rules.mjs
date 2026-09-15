/**
 * Regras do DESIGN-SYSTEM.md (seções 6 e 9) em forma pura, para teste.
 * Cada violação diz a regra, a linha e o trecho.
 */

/** Arquivos da mesa que ainda usam hex cravado; saem da lista na etapa 2. */
export const LEGACY_HEX_FILES = ['TopBar.tsx', 'LeftPanel.tsx', 'RightPanel.tsx', 'ChatPanel.tsx'];

/** Onde `font-display` pode aparecer fora de uma tag (strings de cn). */
const DISPLAY_FILES = ['components/ui/dialog.tsx', 'components/ui/alert-dialog.tsx'];

const EMOJI = /\p{Extended_Pictographic}|[✓✕▶◀➔✦]/u;

function lineOf(content, index) {
  return content.slice(0, index).split('\n').length;
}

function push(out, content, index, rule) {
  const line = lineOf(content, index);
  out.push({ rule, line, text: content.split('\n')[line - 1].trim().slice(0, 120) });
}

export function findViolations(path, content) {
  const p = path.replace(/\\/g, '/');
  const out = [];
  const scan = (regex, rule, accept = () => false) => {
    for (const m of content.matchAll(regex)) if (!accept(m.index)) push(out, content, m.index, rule);
  };

  scan(/\buppercase\b|text-transform:\s*uppercase/g, 'uppercase');
  scan(/\btracking-(wider|widest)\b/g, 'tracking');
  if (!p.endsWith('.css')) scan(new RegExp(EMOJI.source, 'gu'), 'emoji');

  if (!p.endsWith('.css') && !DISPLAY_FILES.some((f) => p.endsWith(f))) {
    scan(/\bfont-display\b/g, 'font-display', (index) => {
      const tag = content.slice(content.lastIndexOf('<', index), index);
      return /^<(h1|DialogTitle|AlertDialogTitle)\b/.test(tag) || tag.includes('data-brand');
    });
  }

  if (!p.endsWith('.css') && !LEGACY_HEX_FILES.some((f) => p.endsWith(`/${f}`))) scan(/\bbg-\[#[0-9a-fA-F]{3,8}\]/g, 'hex-surface');
  if (!p.endsWith('.css')) scan(/(?<![\w-])(lg|xl):grid-cols-([6-9]|1[0-2])\b/g, 'grid-cols');

  return out.sort((a, b) => a.line - b.line);
}
