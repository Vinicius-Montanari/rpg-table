/**
 * Templates de ficha — geram a estrutura de seções/campos a partir de uma chave.
 * Módulo puro (sem banco). Usado ao criar uma ficha.
 */

export type FieldType =
  | 'attribute' // atributo com valor + modificador (click-to-roll)
  | 'skill' // perícia: modificador + proficiência (click-to-roll)
  | 'number'
  | 'text'
  | 'longtext'
  | 'resource' // valor atual/máximo (ex.: espaços de magia)
  | 'checkbox'
  | 'attack' // bônus de acerto + dano
  | 'spell' // nível, acerto ou salvaguarda, dano ou cura
  | 'item'; // quantidade, cura ou dano

export interface SheetField {
  id: string;
  label: string;
  type: FieldType;
  value?: string | number | boolean;
  modifier?: number;
  ability?: string; // para 'skill': atributo base
  proficient?: boolean;
  attackBonus?: number;
  damage?: string;
  damageType?: string;
  /** 0 = truque */
  spellLevel?: number;
  saveAbility?: string;
  saveDc?: number;
  heal?: string;
  quantity?: number;
  /** Máximo de um 'resource'. */
  max?: number;
  /** Marca o 'resource' como espaços de magia desse nível. */
  spellSlotLevel?: number;
}

export interface SheetSection {
  id: string;
  title: string;
  fields: SheetField[];
}

export type TemplateKey = 'dnd5e' | 'custom';

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const attr = (label: string): SheetField => ({
  id: slug(label),
  label,
  type: 'attribute',
  value: 10,
  modifier: 0,
});

const skill = (label: string, ability: string): SheetField => ({
  id: slug(label),
  label,
  type: 'skill',
  ability,
  modifier: 0,
  proficient: false,
});

const num = (label: string, value = 0): SheetField => ({ id: slug(label), label, type: 'number', value });
const text = (label: string, value = ''): SheetField => ({ id: slug(label), label, type: 'text', value });
const long = (label: string): SheetField => ({ id: slug(label), label, type: 'longtext', value: '' });
const spellSlots = (level: number): SheetField => ({
  id: `espacos_nivel_${level}`,
  label: `${level}º nível`,
  type: 'resource',
  value: 0,
  max: 0,
  spellSlotLevel: level,
});

/** Template completo de D&D 5e (PT-BR). */
export function dnd5eTemplate(): SheetSection[] {
  return [
    {
      id: 'detalhes',
      title: 'Detalhes',
      fields: [
        text('Classe e Nível'),
        text('Antecedente'),
        text('Raça'),
        text('Tendência'),
        num('Pontos de Experiência'),
        num('Inspiração'),
        num('Bônus de Proficiência', 2),
      ],
    },
    {
      id: 'atributos',
      title: 'Atributos',
      fields: [
        attr('Força'),
        attr('Destreza'),
        attr('Constituição'),
        attr('Inteligência'),
        attr('Sabedoria'),
        attr('Carisma'),
      ],
    },
    {
      id: 'testes_resistencia',
      title: 'Testes de Resistência',
      fields: [
        skill('Força', 'forca'),
        skill('Destreza', 'destreza'),
        skill('Constituição', 'constituicao'),
        skill('Inteligência', 'inteligencia'),
        skill('Sabedoria', 'sabedoria'),
        skill('Carisma', 'carisma'),
      ],
    },
    {
      id: 'pericias',
      title: 'Perícias',
      fields: [
        skill('Acrobacia', 'destreza'),
        skill('Adestrar Animais', 'sabedoria'),
        skill('Arcanismo', 'inteligencia'),
        skill('Atletismo', 'forca'),
        skill('Atuação', 'carisma'),
        skill('Enganação', 'carisma'),
        skill('Furtividade', 'destreza'),
        skill('História', 'inteligencia'),
        skill('Intimidação', 'carisma'),
        skill('Intuição', 'sabedoria'),
        skill('Investigação', 'inteligencia'),
        skill('Medicina', 'sabedoria'),
        skill('Natureza', 'inteligencia'),
        skill('Percepção', 'sabedoria'),
        skill('Persuasão', 'carisma'),
        skill('Prestidigitação', 'destreza'),
        skill('Religião', 'inteligencia'),
        skill('Sobrevivência', 'sabedoria'),
      ],
    },
    {
      id: 'combate',
      title: 'Combate',
      fields: [
        num('Classe de Armadura', 10),
        num('Iniciativa'),
        text('Deslocamento', '9m'),
        text('Dados de Vida'),
        text('Testes contra a Morte'),
      ],
    },
    { id: 'ataques', title: 'Ataques', fields: [] },
    {
      id: 'conjuracao',
      title: 'Conjuração',
      fields: [
        text('Classe Conjuradora'),
        text('Habilidade de Conjuração'),
        num('CD da Magia', 8),
        num('Bônus de Ataque de Magia'),
      ],
    },
    { id: 'magias', title: 'Magias', fields: [] },
    {
      id: 'espacos_de_magia',
      title: 'Espaços de magia',
      fields: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(spellSlots),
    },
    { id: 'itens', title: 'Itens', fields: [] },
    {
      id: 'caracteristicas',
      title: 'Características e Traços',
      fields: [
        long('Traços de Personalidade'),
        long('Ideais'),
        long('Vínculos'),
        long('Fraquezas'),
        long('Características e Habilidades'),
        long('Outras Proficiências e Idiomas'),
        long('Equipamento'),
      ],
    },
  ];
}

/** Template em branco (Personalizada): uma seção geral mínima. */
export function customTemplate(): SheetSection[] {
  return [
    {
      id: 'geral',
      title: 'Geral',
      fields: [num('Nível', 1)],
    },
  ];
}

export function sectionsForTemplate(key: string): SheetSection[] {
  return key === 'dnd5e' ? dnd5eTemplate() : customTemplate();
}
