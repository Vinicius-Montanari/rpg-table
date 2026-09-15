import { useEffect, useState } from 'react';
import { getSheet, saveSheetTemplate, updateSheet } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { emitSendMessage, emitUpdateSheetStat } from '../../realtime/socket';
import { buildAttributeRoll } from '../../sheets/clickToRoll';
import type { CharacterSheet, HpStat, SheetField, SheetFieldType, SheetSection } from '../../types';
import { toast } from '@/components/ui/sonner';
import { askText } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';

export type SheetMode = 'board' | 'library';

export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Estado e ações de uma ficha aberta, compartilhados pelo diálogo e pela gaveta da mesa. */
export function useSheetEditor(sheetId: string, mode: SheetMode, campaignId?: string) {
  const token = useAuthStore((s) => s.token)!;
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [sections, setSections] = useState<SheetSection[]>([]);
  const [hp, setHpState] = useState<HpStat>({ current: 0, max: 0 });
  const [loadError, setLoadError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSheet(null);
    setLoadError('');
    setDirty(false);
    getSheet(token, sheetId)
      .then((r) => {
        setSheet(r.sheet);
        setSections(r.sheet.sections ?? []);
        setHpState(r.sheet.derivedStats?.hp ?? { current: 0, max: 0 });
      })
      .catch((e) => setLoadError(errorMessage(e, 'Não foi possível carregar a ficha.')));
  }, [sheetId, token]);

  function setHp(next: HpStat) {
    setHpState(next);
    setDirty(true);
  }

  function patchField(si: number, fi: number, patch: Partial<SheetField>) {
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.map((f, j) => (j !== fi ? f : { ...f, ...patch })) })));
    setDirty(true);
  }

  function addField(si: number, label: string, type: SheetFieldType) {
    if (!label.trim()) return;
    const id = `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const base: SheetField = { id, label: label.trim(), type, value: type === 'checkbox' ? false : type === 'number' ? 0 : '' };
    if (type === 'attribute' || type === 'skill') base.modifier = 0;
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: [...s.fields, base] })));
    setDirty(true);
  }

  function removeField(si: number, fi: number) {
    setSections((prev) => prev.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.filter((_, j) => j !== fi) })));
    setDirty(true);
  }

  function addSection(title: string) {
    if (!title.trim()) return;
    setSections((prev) => [...prev, { id: `s_${Date.now()}`, title: title.trim(), fields: [] }]);
    setDirty(true);
  }

  function roll(label: string, mod: number) {
    const cmd = buildAttributeRoll(mod);
    if (mode === 'board' && campaignId) {
      emitSendMessage(campaignId, cmd);
      toast(`${label}: rolado no chat`, { description: cmd.replace('/r ', '') });
    } else {
      const d20 = 1 + Math.floor(Math.random() * 20);
      toast(`Teste de ${label}: ${d20 + mod}`, { description: `1d20${signed(mod)} (d20 = ${d20})` });
    }
  }

  async function save() {
    setSaving(true);
    try {
      await updateSheet(token, sheetId, { sections, derivedStats: { hp } });
      if (mode === 'board' && campaignId) emitUpdateSheetStat(campaignId, sheetId, hp.current, hp.max);
      setDirty(false);
      toast.success('Ficha salva');
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível salvar a ficha.'));
    } finally {
      setSaving(false);
    }
  }

  async function saveAsTemplate() {
    const name = await askText({
      title: 'Salvar como modelo',
      label: 'Nome do modelo',
      description: 'O modelo guarda as seções e os campos desta ficha para criar outras iguais.',
      placeholder: 'Minha ficha de Tormenta20',
      confirmLabel: 'Salvar modelo',
    });
    if (!name) return;
    try {
      await saveSheetTemplate(token, name, sections);
      toast.success(`Modelo "${name}" salvo`);
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível salvar o modelo.'));
    }
  }

  return { sheet, sections, hp, loadError, dirty, saving, setHp, patchField, addField, removeField, addSection, roll, save, saveAsTemplate };
}

export type SheetEditor = ReturnType<typeof useSheetEditor>;
