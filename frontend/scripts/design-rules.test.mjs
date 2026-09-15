import { describe, expect, it } from 'vitest';
import { findViolations } from './design-rules.mjs';

const rules = (path, content) => findViolations(path, content).map((v) => v.rule);

describe('findViolations', () => {
  it('acusa caixa alta e tracking largo', () => {
    expect(rules('src/a.tsx', '<p className="uppercase tracking-wider">x</p>')).toEqual(['uppercase', 'tracking']);
  });

  it('acusa emoji e setas de texto', () => {
    expect(rules('src/a.tsx', '<span>🎲 Rolar</span>')).toEqual(['emoji']);
    expect(rules('src/a.tsx', '<span>Voltar ◀</span>')).toEqual(['emoji']);
  });

  it('aceita font-display em h1, DialogTitle e marca, e acusa no resto', () => {
    expect(rules('src/a.tsx', '<h1 className="font-display text-2xl">Campanhas</h1>')).toEqual([]);
    expect(rules('src/a.tsx', '<DialogTitle className="font-display">Nova</DialogTitle>')).toEqual([]);
    expect(rules('src/a.tsx', '<span data-brand className="font-display">VTT</span>')).toEqual([]);
    expect(rules('src/a.tsx', '<h3 className="font-display text-xs">Grupo</h3>')).toEqual(['font-display']);
  });

  it('aceita font-display dentro dos componentes de diálogo', () => {
    expect(rules('src/components/ui/dialog.tsx', 'cn("font-display text-lg")')).toEqual([]);
  });

  it('acusa hex cravado em superfície, exceto nos arquivos legados da mesa', () => {
    expect(rules('src/components/Foo.tsx', '<div className="bg-[#050A11]" />')).toEqual(['hex-surface']);
    expect(rules('src/components/RightPanel.tsx', '<div className="bg-[#050A11]" />')).toEqual([]);
    expect(rules('src/index.css', '.btn { @apply bg-[#A98BFF]; }')).toEqual([]);
  });

  it('acusa grade de 6+ colunas em lg/xl', () => {
    expect(rules('src/a.tsx', '<div className="lg:grid-cols-6" />')).toEqual(['grid-cols']);
    expect(rules('src/a.tsx', '<div className="2xl:grid-cols-6 sm:grid-cols-6" />')).toEqual([]);
  });

  it('informa a linha da violação', () => {
    const [v] = findViolations('src/a.tsx', 'const a = 1;\n<p className="uppercase">x</p>');
    expect(v.line).toBe(2);
  });
});
