import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Heart } from '@phosphor-icons/react';
import { useAuthStore } from '../store/useAuthStore';
import { createSheet, updateSheet } from '../api/client';
import { SRD_RACES, SRD_CLASSES, SRD_SKILLS, SRD_BACKGROUNDS } from '../data/srdData';
import { SPELL_SLOTS_LEVEL_1, weaponAttackField } from '../data/srdCombat';
import type { SheetSection, SheetField } from '../types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

const STEPS = ['Conceito e raça', 'Classe e atributos', 'Perícias', 'Revisão'] as const;
const ABILITIES = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'] as const;
type Step = 1 | 2 | 3 | 4;
const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

function OptionCard({ selected, disabled, onClick, children }: { selected: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'rounded-xl border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        selected ? 'border-primary/60 bg-primary/10' : 'border-border/60 bg-card hover:border-primary/35',
      )}
    >
      {children}
    </button>
  );
}

interface Props {
  campaignId?: string;
  onClose: () => void;
  onCreated: (sheetId: string) => void;
}

const ALIGNMENTS = [
  'Leal e Bom', 'Neutro e Bom', 'Caótico e Bom',
  'Leal e Neutro', 'Neutro Neutro', 'Caótico e Neutro',
  'Leal e Mau', 'Neutro e Mau', 'Caótico e Mau',
];

export function CharacterWizardModal({ campaignId, onClose, onCreated }: Props) {
  const token = useAuthStore((s) => s.token)!;
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Estado do Personagem
  const [name, setName] = useState('');
  const [raceKey, setRaceKey] = useState<string>('Humano');
  const [classKey, setClassKey] = useState<string>('Guerreiro');
  const [background, setBackground] = useState('Herói do Povo');
  const [alignment, setAlignment] = useState('Leal e Bom');

  // Atributos Base (Inicia com recomendados de Guerreiro)
  const [baseScores, setBaseScores] = useState<Record<string, number>>(
    SRD_CLASSES['Guerreiro'].recommendedAttributes
  );

  // Perícias Escolhidas
  const [selectedSkills, setSelectedSkills] = useState<string[]>(['Atletismo', 'Intimidação']);

  const currentRace = SRD_RACES[raceKey] || SRD_RACES['Humano'];
  const currentClass = SRD_CLASSES[classKey] || SRD_CLASSES['Guerreiro'];

  // Troca de classe com atualização automática de Atributos Recomendados e Perícias
  function selectClass(key: string) {
    setClassKey(key);
    const cls = SRD_CLASSES[key] || SRD_CLASSES['Guerreiro'];
    if (cls.recommendedAttributes) {
      setBaseScores({ ...cls.recommendedAttributes });
    }
    setSelectedSkills(cls.skillChoices.slice(0, cls.numSkillChoices));
  }

  // Função auxiliar para calcular total do atributo (Base + Raça)
  function getFinalScore(ability: string): number {
    const base = baseScores[ability] ?? 10;
    const racialBonus = currentRace.abilityBonuses[ability] ?? 0;
    return base + racialBonus;
  }

  // Função para calcular modificador de atributo
  function getModifier(score: number): number {
    return Math.floor((score - 10) / 2);
  }

  // HP Inicial = Dado de Vida da Classe + Mod CON
  const conMod = getModifier(getFinalScore('CON'));
  const initialHp = Math.max(1, currentClass.hitDie + conMod);

  // Toggle de seleção de perícia
  function toggleSkill(skillName: string) {
    if (selectedSkills.includes(skillName)) {
      setSelectedSkills(selectedSkills.filter((s) => s !== skillName));
    } else {
      if (selectedSkills.length >= currentClass.numSkillChoices) return;
      setSelectedSkills([...selectedSkills, skillName]);
    }
  }

  // Gera as seções formatadas da ficha em JSON
  function buildSections(): SheetSection[] {
    // Seção 1: Atributos de Habilidade
    const attrFields: SheetField[] = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'].map((ab) => {
      const total = getFinalScore(ab);
      const mod = getModifier(total);
      return {
        id: `attr_${ab.toLowerCase()}`,
        label: ab,
        type: 'attribute',
        value: total,
        modifier: mod,
      };
    });

    // Seção 2: Perícias Proficientes
    const skillFields: SheetField[] = SRD_SKILLS.map((s) => {
      const isProficient = selectedSkills.includes(s.name);
      const abMod = getModifier(getFinalScore(s.ability));
      const profBonus = isProficient ? 2 : 0; // Bônus de proficiência Nível 1 = +2
      return {
        id: `skill_${s.name.toLowerCase().replace(/\s+/g, '_')}`,
        label: `${s.name} (${s.ability})`,
        type: 'skill',
        value: s.name,
        modifier: abMod + profBonus,
        proficient: isProficient,
        ability: s.ability,
      };
    });

    // Seção 3: Traços & Equipamentos
    const traitFields: SheetField[] = [
      { id: 't_race', label: 'Raça', type: 'text', value: `${currentRace.name} (${currentRace.traits.join(', ')})` },
      { id: 't_class', label: 'Classe', type: 'text', value: `${currentClass.name} (Dado de Vida: 1d${currentClass.hitDie})` },
      { id: 't_bg', label: 'Antecedente', type: 'text', value: background },
      { id: 't_align', label: 'Alinhamento', type: 'text', value: alignment },
      { id: 't_speed', label: 'Deslocamento', type: 'number', value: currentRace.speed },
    ];

    const equipFields: SheetField[] = currentClass.defaultEquipment.map((eq, i) => ({
      id: `eq_${i}`,
      label: `Equipamento ${i + 1}`,
      type: 'text',
      value: eq,
    }));

    // Armas do equipamento inicial viram ataques roláveis; conjuradores ganham os espaços de 1º nível.
    const combatMods = { FOR: getModifier(getFinalScore('FOR')), DES: getModifier(getFinalScore('DES')) };
    const attackFields = currentClass.defaultEquipment
      .map((eq, i) => weaponAttackField(eq, i, combatMods))
      .filter((f): f is SheetField => f !== null);
    const slotCount = SPELL_SLOTS_LEVEL_1[classKey] ?? 0;
    const slotSections: SheetSection[] =
      slotCount > 0
        ? [{ id: 'sec_slots', title: 'Espaços de magia', fields: [{ id: 'espacos_nivel_1', label: '1º nível', type: 'resource', value: slotCount, max: slotCount, spellSlotLevel: 1 }] }]
        : [];

    return [
      { id: 'sec_attrs', title: 'Atributos de Habilidade', fields: attrFields },
      { id: 'sec_skills', title: 'Perícias & Modificadores', fields: skillFields },
      { id: 'sec_attacks', title: 'Ataques', fields: attackFields },
      { id: 'sec_traits', title: 'Características do Personagem', fields: traitFields },
      { id: 'sec_equip', title: 'Equipamentos Iniciais', fields: equipFields },
      ...slotSections,
    ];
  }

  async function handleFinalSubmit() {
    if (!name.trim()) {
      setError('Digite o nome do personagem.');
      setStep(1);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const sections = buildSections();
      const res = await createSheet(token, {
        campaignId: campaignId || undefined,
        name: name.trim(),
        system: 'D&D 5e',
        templateKey: 'dnd5e',
      });

      // Atualiza a ficha criada com as seções, atributos e HP gerados pelo assistente
      await updateSheet(token, res.sheet._id, {
        sections,
        attributes: {
          FOR: { value: getFinalScore('FOR'), modifier: getModifier(getFinalScore('FOR')) },
          DES: { value: getFinalScore('DES'), modifier: getModifier(getFinalScore('DES')) },
          CON: { value: getFinalScore('CON'), modifier: getModifier(getFinalScore('CON')) },
          INT: { value: getFinalScore('INT'), modifier: getModifier(getFinalScore('INT')) },
          SAB: { value: getFinalScore('SAB'), modifier: getModifier(getFinalScore('SAB')) },
          CAR: { value: getFinalScore('CAR'), modifier: getModifier(getFinalScore('CAR')) },
        },
        derivedStats: {
          hp: { current: initialHp, max: initialHp },
        },
      });

      onCreated(res.sheet._id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao criar ficha');
    } finally {
      setLoading(false);
    }
  }

  function next() {
    if (step === 1 && !name.trim()) {
      setError('Digite o nome do personagem para continuar.');
      return;
    }
    setError('');
    setStep((s) => Math.min(4, s + 1) as Step);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="border-b border-border/60 px-6 pt-5 pb-4">
          <DialogTitle>Novo personagem D&D 5e</DialogTitle>
          <DialogDescription>
            Passo <span className="font-num">{step}</span> de <span className="font-num">4</span> · {STEPS[step - 1]}
          </DialogDescription>
          <ol className="mt-3 grid grid-cols-4 gap-2" aria-label="Progresso">
            {STEPS.map((label, i) => (
              <li key={label} className={cn('h-1 rounded-full', i < step ? 'bg-primary' : 'bg-muted')}>
                <span className="sr-only">{label}</span>
              </li>
            ))}
          </ol>
        </DialogHeader>

        {error && (
          <p role="alert" className="border-b border-destructive/30 bg-destructive/10 px-6 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <div className="space-y-6">
              <section className="grid gap-4 sm:grid-cols-2">
                <Field id="wiz-name" label="Nome do personagem">
                  <Input id="wiz-name" autoFocus placeholder="Lyra Venhart" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field id="wiz-background" label="Antecedente">
                  <Select value={background} onValueChange={setBackground}>
                    <SelectTrigger id="wiz-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SRD_BACKGROUNDS.map((bg) => (
                        <SelectItem key={bg.name} value={bg.name}>
                          {bg.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field id="wiz-alignment" label="Tendência" className="sm:col-span-2">
                  <Select value={alignment} onValueChange={setAlignment}>
                    <SelectTrigger id="wiz-alignment">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALIGNMENTS.map((al) => (
                        <SelectItem key={al} value={al}>
                          {al}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </section>

              <section>
                <h3 className="mb-3 text-[15px] font-semibold">Raça</h3>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {Object.entries(SRD_RACES).map(([key, r]) => (
                    <OptionCard key={key} selected={raceKey === key} onClick={() => setRaceKey(key)}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{r.name}</span>
                        <span className="font-num text-xs text-muted-foreground">{r.speed} ft</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {Object.entries(r.abilityBonuses).map(([ab, bonus]) => (
                          <Badge key={ab} variant="neutral" className="font-num">
                            {signed(bonus)} {ab}
                          </Badge>
                        ))}
                      </div>
                    </OptionCard>
                  ))}
                </div>
              </section>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <section>
                <h3 className="mb-3 text-[15px] font-semibold">Classe</h3>
                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-4">
                  {Object.entries(SRD_CLASSES).map(([key, c]) => (
                    <OptionCard key={key} selected={classKey === key} onClick={() => selectClass(key)}>
                      <span className="block text-sm font-semibold">{c.name}</span>
                      <span className="font-num block text-xs text-muted-foreground">Dado de vida 1d{c.hitDie}</span>
                      <span className="block text-[11px] text-muted-foreground">Resistência: {c.savingThrows.join(', ')}</span>
                    </OptionCard>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-semibold">Atributos</h3>
                    <p className="text-xs text-muted-foreground">Valor base de 3 a 18, somado ao bônus de {currentRace.name}.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button type="button" variant="ghost" size="sm" onClick={() => selectClass(classKey)}>
                      Usar valores sugeridos
                    </Button>
                    <span className="flex items-center gap-1.5 text-sm">
                      <Heart size={16} className="text-success" />
                      PV iniciais <span className="font-num font-semibold">{initialHp}</span>
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                  {ABILITIES.map((ab) => {
                    const base = baseScores[ab] ?? 10;
                    const racial = currentRace.abilityBonuses[ab] ?? 0;
                    const total = base + racial;
                    return (
                      <div key={ab} className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-card p-3">
                        <label htmlFor={`wiz-attr-${ab}`} className="text-xs font-medium text-muted-foreground">
                          {ab}
                        </label>
                        <Input
                          id={`wiz-attr-${ab}`}
                          type="number"
                          min={3}
                          max={18}
                          className="font-num h-9 w-16 text-center"
                          value={base}
                          onChange={(e) => setBaseScores({ ...baseScores, [ab]: Math.max(3, Math.min(18, Number(e.target.value))) })}
                        />
                        <span className="font-num text-[11px] text-muted-foreground">
                          {racial > 0 ? `${base} + ${racial} = ${total}` : `${total}`}
                        </span>
                        <span className="font-num text-base font-semibold">{signed(getModifier(total))}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold">Perícias de {currentClass.name}</h3>
                  <p className="text-xs text-muted-foreground">Escolha até {currentClass.numSkillChoices} entre as perícias da classe.</p>
                </div>
                <Badge variant={selectedSkills.length === currentClass.numSkillChoices ? 'success' : 'default'} className="font-num">
                  {selectedSkills.length} de {currentClass.numSkillChoices}
                </Badge>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {SRD_SKILLS.map((s) => {
                  const isClassSkill = currentClass.skillChoices.includes(s.name);
                  const isSelected = selectedSkills.includes(s.name);
                  const total = getModifier(getFinalScore(s.ability)) + (isSelected ? 2 : 0);
                  return (
                    <OptionCard key={s.name} selected={isSelected} disabled={!isClassSkill} onClick={() => toggleSkill(s.name)}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{s.name}</span>
                        <span className="font-num text-sm font-semibold">{signed(total)}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {s.ability} · {isClassSkill ? (isSelected ? 'Proficiente' : 'Disponível') : 'Fora da classe'}
                      </span>
                    </OptionCard>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border/60 bg-card p-5">
                <div>
                  <p className="text-lg font-semibold">{name || 'Sem nome'}</p>
                  <p className="text-sm text-muted-foreground">
                    {currentRace.name} · {currentClass.name} nível 1 · {background} · {alignment}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge variant="success" className="font-num">
                    PV {initialHp}
                  </Badge>
                  <Badge variant="neutral" className="font-num">
                    Dado de vida 1d{currentClass.hitDie}
                  </Badge>
                </div>
              </div>

              <section>
                <h3 className="mb-2 text-[15px] font-semibold">Atributos finais</h3>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {ABILITIES.map((ab) => {
                    const total = getFinalScore(ab);
                    return (
                      <div key={ab} className="rounded-xl border border-border/60 bg-card p-2 text-center">
                        <span className="block text-xs text-muted-foreground">{ab}</span>
                        <span className="font-num block text-base font-semibold">{signed(getModifier(total))}</span>
                        <span className="font-num block text-[11px] text-muted-foreground">{total}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-[15px] font-semibold">Perícias proficientes</h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedSkills.map((sk) => {
                    const ability = SRD_SKILLS.find((s) => s.name === sk)?.ability ?? 'FOR';
                    return (
                      <Badge key={sk} variant="default">
                        {sk} <span className="font-num ml-1">{signed(getModifier(getFinalScore(ability)) + 2)}</span>
                      </Badge>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-[15px] font-semibold">Equipamento inicial</h3>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {currentClass.defaultEquipment.map((eq, i) => (
                    <li key={i}>{eq}</li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 border-t border-border/60 px-6 py-4 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => setStep((s) => Math.max(1, s - 1) as Step)} disabled={step === 1 || loading}>
            <ArrowLeft size={16} />
            Voltar
          </Button>
          {step < 4 ? (
            <Button type="button" onClick={next}>
              Continuar
              <ArrowRight size={16} />
            </Button>
          ) : (
            <Button type="button" onClick={handleFinalSubmit} disabled={loading}>
              {loading ? 'Criando ficha…' : 'Criar personagem'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
