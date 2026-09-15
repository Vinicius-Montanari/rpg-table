import { useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { createSheet, updateSheet } from '../api/client';
import {
  SRD_RACES,
  SRD_CLASSES,
  SRD_SKILLS,
  SRD_BACKGROUNDS,
} from '../data/srdData';
import type { SheetSection, SheetField } from '../types';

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
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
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

    return [
      { id: 'sec_attrs', title: 'Atributos de Habilidade', fields: attrFields },
      { id: 'sec_skills', title: 'Perícias & Modificadores', fields: skillFields },
      { id: 'sec_traits', title: 'Características do Personagem', fields: traitFields },
      { id: 'sec_equip', title: 'Equipamentos Iniciais', fields: equipFields },
    ];
  }

  async function handleFinalSubmit() {
    if (!name.trim()) {
      setError('Por favor, digite o nome do personagem.');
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-[780px] flex-col rounded-2xl border border-white/[0.07] bg-[#060C14] shadow-2xl overflow-hidden relative text-[#E8EDF6] font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Topo do Assistente */}
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#A98BFF]/30 bg-[#A98BFF]/10 text-xl text-[#A98BFF]">
              ✨
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#E8EDF6]">
                Assistente de Criação D&D 5ª Edição
              </h2>
              <span className="text-[11px] font-mono text-[#7C8899]">
                Passo {step} de 4 — {step === 1 ? 'Conceito & Raça' : step === 2 ? 'Classe & Atributos' : step === 3 ? 'Perícias' : 'Revisão Final'}
              </span>
            </div>
          </div>

          <button className="btn btn-ghost text-xs px-2.5" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Barra de Progresso */}
        <div className="h-1 w-full bg-white/[0.03]">
          <div
            className="h-full bg-gradient-to-r from-[#8B6BF5] to-[#A98BFF] transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {error && <div className="bg-red-950/40 border-b border-red-500/30 px-6 py-2 text-xs text-red-300">{error}</div>}

        {/* Conteúdo dos Passos */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {/* PASSO 1: Conceito & Raça */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 space-y-4">
                <h3 className="text-xs font-semibold text-[#A98BFF]">
                  📜 Conceito do Herói
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#B4BECC] mb-1">Nome do Personagem *</label>
                    <input
                      className="input font-semibold text-[#E8EDF6]"
                      placeholder="Ex: Valerius Vane, Eldrin Lunaris..."
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B4BECC] mb-1">Antecedente (Background)</label>
                    <select
                      className="input"
                      value={background}
                      onChange={(e) => setBackground(e.target.value)}
                    >
                      {SRD_BACKGROUNDS.map((bg) => (
                        <option key={bg.name} value={bg.name} className="bg-[#060C14] text-[#E8EDF6]">
                          {bg.name} — {bg.trait}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B4BECC] mb-1">Alinhamento Moral</label>
                  <select
                    className="input"
                    value={alignment}
                    onChange={(e) => setAlignment(e.target.value)}
                  >
                    {ALIGNMENTS.map((al) => (
                      <option key={al} value={al} className="bg-[#060C14] text-[#E8EDF6]">
                        {al}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Seletor de Raça */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-[#E8EDF6]">
                  🧝 Selecione a Raça do Personagem
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {Object.entries(SRD_RACES).map(([key, r]) => {
                    const isSelected = raceKey === key;
                    return (
                      <div
                        key={key}
                        onClick={() => setRaceKey(key)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                          isSelected
                            ? 'border-[#A98BFF] bg-[#A98BFF]/15 shadow-lg glow-purple'
                            : 'border-white/[0.07] bg-white/[0.02] hover:border-[#A98BFF]/40'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-semibold text-sm text-[#A98BFF]">{r.name}</span>
                          <span className="text-[10px] font-num text-[#7C8899]">{r.speed}ft</span>
                        </div>
                        <p className="text-[11px] text-[#B4BECC] line-clamp-2 mb-2">{r.description}</p>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(r.abilityBonuses).map(([ab, bonus]) => (
                            <span key={ab} className="tag text-[9px] bg-[#A98BFF]/15 text-[#A98BFF] font-num">
                              +{bonus} {ab}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PASSO 2: Classe & Atributos */}
          {step === 2 && (
            <div className="space-y-5">
              {/* Seletor de Classe */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-[#E8EDF6]">
                  ⚔️ Escolha a Classe de Combate
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {Object.entries(SRD_CLASSES).map(([key, c]) => {
                    const isSelected = classKey === key;
                    return (
                      <div
                        key={key}
                        onClick={() => selectClass(key)}
                        className={`cursor-pointer rounded-xl border p-3 transition-all ${
                          isSelected
                            ? 'border-[#A98BFF] bg-[#A98BFF]/15 shadow-lg glow-purple'
                            : 'border-white/[0.07] bg-white/[0.02] hover:border-[#A98BFF]/40'
                        }`}
                      >
                        <div className="font-semibold text-xs text-[#A98BFF]">{c.name}</div>
                        <div className="text-[10px] text-[#B4BECC] font-num mt-0.5">
                          Dado Vida: <strong className="text-[#E8EDF6]">1d{c.hitDie}</strong>
                        </div>
                        <div className="text-[9px] text-[#7C8899] mt-1">
                          Resistência: {c.savingThrows.join(', ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Distribuição de Atributos */}
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-[#A98BFF]">
                      💪 Pontos de Atributo + Bônus da Raça ({currentRace.name})
                    </h3>
                    <button
                      type="button"
                      onClick={() => selectClass(classKey)}
                      className="text-[10px] font-mono px-2 py-0.5 rounded border border-[#A98BFF]/30 bg-[#A98BFF]/10 text-[#A98BFF] hover:bg-[#A98BFF]/20 transition-all"
                      title="Restaurar a distribuição recomendada para esta classe"
                    >
                      ⚡ Usar Recomendados ({currentClass.name})
                    </button>
                  </div>
                  <span className="text-xs font-num text-[#34D399] font-semibold">
                    ❤️ HP Inicial: {initialHp} PVs
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                  {['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'].map((ab) => {
                    const base = baseScores[ab] ?? 10;
                    const racialBonus = currentRace.abilityBonuses[ab] ?? 0;
                    const total = base + racialBonus;
                    const mod = getModifier(total);
                    const modFormatted = mod >= 0 ? `+${mod}` : `${mod}`;

                    return (
                      <div key={ab} className="rune-card">
                        <span className="text-[10px] font-semibold text-[#A98BFF]">{ab}</span>
                        <input
                          type="number"
                          min={3}
                          max={18}
                          className="input w-14 text-center text-xs font-bold font-num my-1"
                          value={base}
                          onChange={(e) =>
                            setBaseScores({ ...baseScores, [ab]: Math.max(3, Math.min(18, Number(e.target.value))) })
                          }
                        />
                        <div className="text-[10px] font-num text-[#7C8899]">
                          {racialBonus > 0 ? `+${racialBonus} raça` : 'base'} = <strong className="text-[#E8EDF6]">{total}</strong>
                        </div>
                        <span className="font-num text-sm font-bold text-[#A98BFF] mt-1">
                          Mod: {modFormatted}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* PASSO 3: Perícias */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-xs font-semibold text-[#E8EDF6]">
                    🎯 Proficiências em Perícias ({currentClass.name})
                  </h3>
                  <p className="text-xs text-[#B4BECC]">
                    Selecione até <strong className="text-[#A98BFF]">{currentClass.numSkillChoices} perícias</strong> permitidas para a sua classe.
                  </p>
                </div>
                <span className={`tag font-num text-xs ${selectedSkills.length === currentClass.numSkillChoices ? 'bg-[#34D399]/20 text-[#34D399] border-[#34D399]/40' : 'bg-[#A98BFF]/20 text-[#A98BFF]'}`}>
                  {selectedSkills.length} de {currentClass.numSkillChoices} selecionadas
                </span>
              </div>

              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {SRD_SKILLS.map((s) => {
                  const isClassSkill = currentClass.skillChoices.includes(s.name);
                  const isSelected = selectedSkills.includes(s.name);
                  const abMod = getModifier(getFinalScore(s.ability));
                  const totalMod = abMod + (isSelected ? 2 : 0);
                  const modFormatted = totalMod >= 0 ? `+${totalMod}` : `${totalMod}`;

                  return (
                    <div
                      key={s.name}
                      onClick={() => isClassSkill && toggleSkill(s.name)}
                      className={`rounded-xl border p-3 transition-all ${
                        !isClassSkill
                          ? 'opacity-40 border-white/[0.04] bg-white/[0.01] cursor-not-allowed'
                          : isSelected
                          ? 'border-[#A98BFF] bg-[#A98BFF]/15 shadow-md cursor-pointer glow-purple'
                          : 'border-white/[0.07] bg-white/[0.02] hover:border-[#A98BFF]/30 cursor-pointer'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-medium text-xs text-[#E8EDF6]">{s.name}</span>
                        <span className="font-num text-xs font-bold text-[#A98BFF]">{modFormatted}</span>
                      </div>
                      <div className="flex justify-between text-[10px] text-[#7C8899] font-mono">
                        <span>Atributo: {s.ability}</span>
                        <span>{isClassSkill ? (isSelected ? '✓ Proficiente' : 'Elegível') : 'Não elegível'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PASSO 4: Revisão Final */}
          {step === 4 && (
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-[#E8EDF6]">
                📜 Revisão do Grimório do Herói
              </h3>

              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.028] p-5 space-y-4 shadow-xl">
                <div className="flex justify-between items-start border-b border-white/[0.07] pb-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[#E8EDF6]">{name || 'Herói Sem Nome'}</h2>
                    <p className="text-xs text-[#B4BECC] font-mono mt-0.5">
                      {currentRace.name} {currentClass.name} — Nível 1 | {background} ({alignment})
                    </p>
                  </div>
                  <div className="text-right font-num">
                    <span className="tag bg-red-950/80 border-red-500/40 text-red-300 text-xs px-3 py-1 font-bold">
                      ❤️ {initialHp} PVs
                    </span>
                    <span className="block text-[10px] text-[#7C8899] mt-1">Dado de Vida: 1d{currentClass.hitDie}</span>
                  </div>
                </div>

                {/* Atributos Resumidos */}
                <div>
                  <h4 className="text-[11px] font-semibold text-[#A98BFF] mb-2">Atributos Finais</h4>
                  <div className="grid grid-cols-6 gap-2">
                    {['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'].map((ab) => {
                      const total = getFinalScore(ab);
                      const mod = getModifier(total);
                      return (
                        <div key={ab} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2 text-center">
                          <span className="block text-[9px] font-mono text-[#7C8899]">{ab}</span>
                          <span className="font-num text-base font-bold text-[#A98BFF]">
                            {mod >= 0 ? `+${mod}` : `${mod}`}
                          </span>
                          <span className="block text-[9px] text-[#B4BECC] font-num">({total})</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Perícias Escolhidas */}
                <div>
                  <h4 className="text-[11px] font-semibold text-[#A98BFF] mb-1.5">Perícias Proficientes</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSkills.map((sk) => (
                      <span key={sk} className="tag bg-[#A98BFF]/20 border-[#A98BFF]/40 text-[#A98BFF] text-xs font-medium">
                        ✦ {sk} (+{getModifier(getFinalScore(SRD_SKILLS.find((s) => s.name === sk)?.ability || 'FOR')) + 2})
                      </span>
                    ))}
                  </div>
                </div>

                {/* Equipamento Inicial */}
                <div>
                  <h4 className="text-[11px] font-semibold text-[#A98BFF] mb-1.5">Equipamentos da Classe</h4>
                  <ul className="text-xs text-[#B4BECC] space-y-1 list-disc list-inside font-sans">
                    {currentClass.defaultEquipment.map((eq, i) => (
                      <li key={i}>{eq}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé de Navegação do Assistente */}
        <div className="flex justify-between items-center border-t border-white/[0.07] bg-white/[0.02] px-6 py-4">
          <button
            className="btn btn-ghost text-xs"
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
            disabled={step === 1 || loading}
          >
            ◀ Voltar
          </button>

          {step < 4 ? (
            <button
              className="btn btn-accent text-xs px-5"
              onClick={() => {
                if (step === 1 && !name.trim()) {
                  setError('Por favor, digite o nome do personagem antes de avançar.');
                  return;
                }
                setError('');
                setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4);
              }}
            >
              Avançar Passo ▶
            </button>
          ) : (
            <button
              className="btn btn-accent text-xs px-6 font-semibold shadow-lg glow-purple"
              onClick={handleFinalSubmit}
              disabled={loading}
            >
              {loading ? '⏳ Criando Ficha...' : '✨ Criar Personagem'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
