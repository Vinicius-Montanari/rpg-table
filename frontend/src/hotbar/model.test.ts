import { describe, expect, it } from 'vitest';
import { addPage, emptyHotbar, findFieldSlot, keyForIndex, moveSlot, pinToFirstFree, pruneMissing, readHotbar, removePage, renamePage, setActivePage, setSlot, type Hotbar } from './model';

const field = (fieldId: string) => ({ type: 'field' as const, fieldId });

describe('readHotbar', () => {
  it('sem dados, devolve uma página com 10 espaços vazios', () => {
    const hb = readHotbar(undefined);
    expect(hb.version).toBe(1);
    expect(hb.pages).toHaveLength(1);
    expect(hb.pages[0].slots).toEqual(Array(10).fill(null));
  });

  it('descarta espaços fora do formato, limita a 5 páginas e corrige a página ativa', () => {
    const raw = {
      version: 1,
      activePage: 9,
      pages: Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, slots: [field('a'), { type: 'lixo' }, { type: 'macro', label: 'Sorte', formula: '1d6' }] })),
    };
    const hb = readHotbar({ hotbar: raw });
    expect(hb.pages).toHaveLength(5);
    expect(hb.activePage).toBe(4);
    expect(hb.pages[0].slots.slice(0, 3)).toEqual([field('a'), null, { type: 'macro', label: 'Sorte', formula: '1d6' }]);
    expect(hb.pages[0].slots).toHaveLength(10);
  });

  it('versão desconhecida vira barra vazia', () => {
    expect(readHotbar({ hotbar: { version: 2, pages: [] } }).pages[0].slots.every((s) => s === null)).toBe(true);
  });
});

describe('edição da barra', () => {
  it('pinToFirstFree ocupa o primeiro espaço livre da página ativa', () => {
    const hb = setSlot(emptyHotbar(), 0, 0, field('x'));
    const { hotbar, index } = pinToFirstFree(hb, field('y'));
    expect(index).toBe(1);
    expect(hotbar.pages[0].slots[1]).toEqual(field('y'));
  });

  it('pinToFirstFree não duplica e avisa quando a página está cheia', () => {
    const hb = setSlot(emptyHotbar(), 0, 4, field('x'));
    expect(pinToFirstFree(hb, field('x'))).toEqual({ hotbar: hb, index: 4 });

    let full: Hotbar = emptyHotbar();
    for (let i = 0; i < 10; i++) full = setSlot(full, 0, i, field(`f${i}`));
    expect(pinToFirstFree(full, field('novo')).index).toBeNull();
  });

  it('moveSlot troca dois espaços', () => {
    const hb = setSlot(setSlot(emptyHotbar(), 0, 0, field('a')), 0, 3, field('b'));
    const moved = moveSlot(hb, 0, 0, 3);
    expect(moved.pages[0].slots[0]).toEqual(field('b'));
    expect(moved.pages[0].slots[3]).toEqual(field('a'));
  });

  it('addPage ativa a página nova e para em 5', () => {
    let hb = emptyHotbar();
    for (let i = 0; i < 6; i++) hb = addPage(hb);
    expect(hb.pages).toHaveLength(5);
    expect(hb.activePage).toBe(4);
    expect(hb.pages[1].name).toBe('Página 2');
  });

  it('removePage mantém ao menos uma página e corrige a ativa', () => {
    let hb = addPage(addPage(emptyHotbar()));
    hb = setActivePage(hb, 2);
    hb = removePage(hb, 0);
    expect(hb.pages).toHaveLength(2);
    expect(hb.activePage).toBe(1);
    expect(removePage(removePage(hb, 0), 0).pages).toHaveLength(1);
  });

  it('renamePage apara e ignora nome vazio', () => {
    const hb = renamePage(emptyHotbar(), 0, '  Combate  ');
    expect(hb.pages[0].name).toBe('Combate');
    expect(renamePage(hb, 0, '   ')).toBe(hb);
  });

  it('pruneMissing esvazia campos apagados da ficha e não copia quando nada muda', () => {
    const hb = setSlot(setSlot(emptyHotbar(), 0, 0, field('vivo')), 0, 1, field('apagado'));
    const pruned = pruneMissing(hb, new Set(['vivo']));
    expect(pruned.pages[0].slots.slice(0, 2)).toEqual([field('vivo'), null]);
    expect(pruneMissing(pruned, new Set(['vivo']))).toBe(pruned);
  });

  it('findFieldSlot e keyForIndex', () => {
    const hb = setSlot(addPage(emptyHotbar()), 1, 9, field('z'));
    expect(findFieldSlot(hb, 'z')).toEqual({ page: 1, index: 9 });
    expect(findFieldSlot(hb, 'nada')).toBeNull();
    expect(keyForIndex(0)).toBe('1');
    expect(keyForIndex(9)).toBe('0');
  });
});
