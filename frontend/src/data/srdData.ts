export interface SRDRace {
  name: string;
  speed: number;
  abilityBonuses: Record<string, number>;
  darkvision: boolean;
  traits: string[];
  description: string;
}

export interface SRDClass {
  name: string;
  hitDie: number; // ex: 10 para 1d10
  primaryAbility: string[];
  savingThrows: string[];
  skillChoices: string[];
  numSkillChoices: number;
  description: string;
  defaultEquipment: string[];
  recommendedAttributes: Record<string, number>;
}

export interface SRDSkill {
  name: string;
  ability: string; // FOR, DES, CON, INT, SAB, CAR
  description: string;
}

export const SRD_RACES: Record<string, SRDRace> = {
  Humano: {
    name: 'Humano',
    speed: 30,
    abilityBonuses: { FOR: 1, DES: 1, CON: 1, INT: 1, SAB: 1, CAR: 1 },
    darkvision: false,
    traits: ['Versatilidade Humana (+1 em todos os atributos)', 'Adaptabilidade'],
    description: 'Humanos são a raça mais adaptável e ambiciosa entre as raças comuns.',
  },
  Elfo: {
    name: 'Elfo',
    speed: 30,
    abilityBonuses: { DES: 2 },
    darkvision: true,
    traits: ['Visão no Escuro (60ft)', 'Ancestralidade Feérica (Resistência a Encantamento)', 'Sentidos Aguçados'],
    description: 'Elfos são um povo mágico de graça sutil, vivendo no mundo sem fazer parte totalmente dele.',
  },
  Anão: {
    name: 'Anão',
    speed: 25,
    abilityBonuses: { CON: 2 },
    darkvision: true,
    traits: ['Visão no Escuro (60ft)', 'Resistência Anã (Vantagem contra Venenos)', 'Treinamento Anão em Combate'],
    description: 'Reinos cheios de antigo esplendor, cavados nas profundezas das montanhas por mineiros destemidos.',
  },
  Halfling: {
    name: 'Halfling',
    speed: 25,
    abilityBonuses: { DES: 2 },
    darkvision: false,
    traits: ['Sorte (Rerrola 1 natural em d20)', 'Bravura (Vantagem contra Medo)', 'Agilidade Halfling'],
    description: 'Os pequenos halflings sobrevivem em um mundo cheio de criaturas gigantes sendo discretos e amigáveis.',
  },
  Draconato: {
    name: 'Draconato',
    speed: 30,
    abilityBonuses: { FOR: 2, CAR: 1 },
    darkvision: false,
    traits: ['Ancestral de Dragão (Sopro de Energia)', 'Resistência ao Tipo de Dano do Dragão'],
    description: 'Nascidos de dragões, caminham orgulhosos por um mundo que os saúda com temor compreensível.',
  },
  Gnomo: {
    name: 'Gnomo',
    speed: 25,
    abilityBonuses: { INT: 2 },
    darkvision: true,
    traits: ['Visão no Escuro (60ft)', 'Astúcia Gnômica (Vantagem em Testes de Resistência de Mente)'],
    description: 'Uma energia vibrante e entusiasmo pela vida pulsam em cada fibra do corpo de um gnomo.',
  },
  MeioElfo: {
    name: 'Meio-Elfo',
    speed: 30,
    abilityBonuses: { CAR: 2, DES: 1, CON: 1 },
    darkvision: true,
    traits: ['Visão no Escuro (60ft)', 'Ancestralidade Feérica', 'Versatilidade em Perícias (+2 Perícias)'],
    description: 'Caminhando entre dois mundos, mas sem pertencer verdadeiramente a nenhum deles.',
  },
  MeioOrc: {
    name: 'Meio-Orc',
    speed: 30,
    abilityBonuses: { FOR: 2, CON: 1 },
    darkvision: true,
    traits: ['Visão no Escuro (60ft)', 'Ameaçador (Proficiência em Intimidação)', 'Tenacidade Implacável (Sobrevive com 1 HP)', 'Ataques Selvagens'],
    description: 'Meio-orcs combinam a força física e paixão dos orcs com o intelecto dos humanos.',
  },
  Tiefling: {
    name: 'Tiefling',
    speed: 30,
    abilityBonuses: { CAR: 2, INT: 1 },
    darkvision: true,
    traits: ['Visão no Escuro (60ft)', 'Resistência Infernal (Resistência a Fogo)', 'Legado Infernal (Magias Inatas)'],
    description: 'Ser recebido com olhares desconfiados é a sina de todos os tieflings pelo seu sangue infernal.',
  },
};

export const SRD_CLASSES: Record<string, SRDClass> = {
  Guerreiro: {
    name: 'Guerreiro',
    hitDie: 10,
    primaryAbility: ['FOR', 'DES'],
    savingThrows: ['FOR', 'CON'],
    skillChoices: ['Acrobacia', 'Adestrar Animais', 'Atletismo', 'História', 'Intuição', 'Intimidação', 'Percepção', 'Sobrevivência'],
    numSkillChoices: 2,
    description: 'Mestre do combate marcial, perito com uma grande variedade de armas e armaduras.',
    defaultEquipment: ['Espada Longa (1d8)', 'Cota de Malha (CA 16)', 'Escudo (+2 CA)', 'Besta Leve e 20 Virotes'],
    recommendedAttributes: { FOR: 15, CON: 14, DES: 13, SAB: 12, INT: 10, CAR: 8 },
  },
  Mago: {
    name: 'Mago',
    hitDie: 6,
    primaryAbility: ['INT'],
    savingThrows: ['INT', 'SAB'],
    skillChoices: ['Arcanismo', 'História', 'Investigação', 'Intuição', 'Medicina', 'Religião'],
    numSkillChoices: 2,
    description: 'Um praticante de magia erudito capaz de manipular a própria estrutura da realidade.',
    defaultEquipment: ['Cajado Arcano', 'Livro de Simpatias / Grimório', 'Bolsa de Componentes', 'Adaga (1d4)'],
    recommendedAttributes: { INT: 15, CON: 14, DES: 13, SAB: 12, CAR: 10, FOR: 8 },
  },
  Ladino: {
    name: 'Ladino',
    hitDie: 8,
    primaryAbility: ['DES'],
    savingThrows: ['DES', 'INT'],
    skillChoices: ['Acrobacia', 'Atletismo', 'Enganação', 'Furtividade', 'Intimidação', 'Intuição', 'Investigação', 'Percepção', 'Prestidigitação', 'Persuasão'],
    numSkillChoices: 4,
    description: 'Um trapaceiro versátil que usa furtividade e ataques precisos para superar inimigos.',
    defaultEquipment: ['Rapiéra (1d8)', 'Arco Curtos e 20 Flechas', 'Armadura de Couro (CA 11)', 'Ferramentas de Ladrão'],
    recommendedAttributes: { DES: 15, CON: 14, INT: 13, CAR: 12, SAB: 10, FOR: 8 },
  },
  Clérigo: {
    name: 'Clérigo',
    hitDie: 8,
    primaryAbility: ['SAB'],
    savingThrows: ['SAB', 'CAR'],
    skillChoices: ['História', 'Intuição', 'Medicina', 'Persuasão', 'Religião'],
    numSkillChoices: 2,
    description: 'Um campeão divino que empunha magia abençoada a serviço de um poder superior.',
    defaultEquipment: ['Maça (1d6)', 'Cama de Escamas (CA 14)', 'Escudo Divino (+2 CA)', 'Símbolo Sagrado'],
    recommendedAttributes: { SAB: 15, CON: 14, FOR: 13, CAR: 12, INT: 10, DES: 8 },
  },
  Bardo: {
    name: 'Bardo',
    hitDie: 8,
    primaryAbility: ['CAR'],
    savingThrows: ['DES', 'CAR'],
    skillChoices: ['Acrobacia', 'Adestrar Animais', 'Arcanismo', 'Atletismo', 'Enganação', 'Furtividade', 'História', 'Intimidação', 'Intuição', 'Investigação', 'Medicina', 'Natureza', 'Percepção', 'Persuasão', 'Prestidigitação', 'Religião', 'Sobrevivência'],
    numSkillChoices: 3,
    description: 'Um mestre da música e da magia cujo dom de inspirar transforma o curso das batalhas.',
    defaultEquipment: ['Rapiéra (1d8)', 'Alaúde Musical', 'Armadura de Couro', 'Adaga (1d4)'],
    recommendedAttributes: { CAR: 15, DES: 14, CON: 13, SAB: 12, INT: 10, FOR: 8 },
  },
  Bárbaro: {
    name: 'Bárbaro',
    hitDie: 12,
    primaryAbility: ['FOR'],
    savingThrows: ['FOR', 'CON'],
    skillChoices: ['Adestrar Animais', 'Atletismo', 'Intimidação', 'Natureza', 'Percepção', 'Sobrevivência'],
    numSkillChoices: 2,
    description: 'Um guerreiro feroz que pode entrar em um frenesi de fúria primal para esmagar seus oponentes.',
    defaultEquipment: ['Machado Grande (1d12)', '2x Machadinhas de Arremesso (1d6)', 'Kit de Explorador'],
    recommendedAttributes: { FOR: 15, CON: 14, DES: 13, SAB: 12, CAR: 10, INT: 8 },
  },
  Druida: {
    name: 'Druida',
    hitDie: 8,
    primaryAbility: ['SAB'],
    savingThrows: ['INT', 'SAB'],
    skillChoices: ['Arcanismo', 'Adestrar Animais', 'Intuição', 'Medicina', 'Natureza', 'Percepção', 'Religião', 'Sobrevivência'],
    numSkillChoices: 2,
    description: 'Um sacerdote da Antiga Fé, capaz de assumir formas de feras e invocar as forças da natureza.',
    defaultEquipment: ['Escudo de Madeira (+2 CA)', 'Cimitarra (1d6)', 'Foco Druídico (Visco)', 'Armadura de Couro'],
    recommendedAttributes: { SAB: 15, CON: 14, DES: 13, INT: 12, CAR: 10, FOR: 8 },
  },
  Monge: {
    name: 'Monge',
    hitDie: 8,
    primaryAbility: ['DES', 'SAB'],
    savingThrows: ['FOR', 'DES'],
    skillChoices: ['Acrobacia', 'Atletismo', 'História', 'Intuição', 'Religião', 'Furtividade'],
    numSkillChoices: 2,
    description: 'Um mestre das artes marciais que canaliza a energia divina do seu próprio corpo (Ki).',
    defaultEquipment: ['Espada Curta (1d6)', '10x Dardos (1d4)', 'Kit de Monastério'],
    recommendedAttributes: { DES: 15, SAB: 14, CON: 13, FOR: 12, INT: 10, CAR: 8 },
  },
  Paladino: {
    name: 'Paladino',
    hitDie: 10,
    primaryAbility: ['FOR', 'CAR'],
    savingThrows: ['SAB', 'CAR'],
    skillChoices: ['Atletismo', 'Intimidação', 'Intuição', 'Medicina', 'Persuasão', 'Religião'],
    numSkillChoices: 2,
    description: 'Um guerreiro sagrado vinculado por um juramento solene a combater as forças do mal.',
    defaultEquipment: ['Espada Grande (2d6)', 'Cota de Malha (CA 16)', 'Símbolo Sagrado', 'Kit de Sacerdote'],
    recommendedAttributes: { FOR: 15, CAR: 14, CON: 13, SAB: 12, DES: 10, INT: 8 },
  },
  Patrulheiro: {
    name: 'Patrulheiro',
    hitDie: 10,
    primaryAbility: ['DES', 'SAB'],
    savingThrows: ['FOR', 'DES'],
    skillChoices: ['Adestrar Animais', 'Atletismo', 'Furtividade', 'Intuição', 'Investigação', 'Natureza', 'Percepção', 'Sobrevivência'],
    numSkillChoices: 3,
    description: 'Um caçador das fronteiras selvagens especializado em rastrear inimigos favoritos.',
    defaultEquipment: ['Arco Longo e 20 Flechas', '2x Espadas Curtas (1d6)', 'Armadura de Couro Batido'],
    recommendedAttributes: { DES: 15, SAB: 14, CON: 13, FOR: 12, INT: 10, CAR: 8 },
  },
  Feiticeiro: {
    name: 'Feiticeiro',
    hitDie: 6,
    primaryAbility: ['CAR'],
    savingThrows: ['CON', 'CAR'],
    skillChoices: ['Arcanismo', 'Enganação', 'Intimidação', 'Intuição', 'Persuasão', 'Religião'],
    numSkillChoices: 2,
    description: 'Um conjurador nato cuja magia flui diretamente de uma linhagem ou dádiva ancestral.',
    defaultEquipment: ['Besta Leve e 20 Virotes', 'Foco Arcano (Cristal)', '2x Adagas (1d4)'],
    recommendedAttributes: { CAR: 15, CON: 14, DES: 13, SAB: 12, INT: 10, FOR: 8 },
  },
  Bruxo: {
    name: 'Bruxo',
    hitDie: 8,
    primaryAbility: ['CAR'],
    savingThrows: ['SAB', 'CAR'],
    skillChoices: ['Arcanismo', 'Enganação', 'História', 'Intimidação', 'Investigação', 'Natureza', 'Religião'],
    numSkillChoices: 2,
    description: 'Um conjurador que fez um pacto místico com uma entidade extraordinária de outros planos.',
    defaultEquipment: ['Adaga (1d4)', 'Foco Arcano', 'Armadura de Couro', 'Kit de Erudito'],
    recommendedAttributes: { CAR: 15, CON: 14, DES: 13, SAB: 12, INT: 10, FOR: 8 },
  },
};

export const SRD_SKILLS: SRDSkill[] = [
  { name: 'Acrobacia', ability: 'DES', description: 'Manter o equilíbrio em superfícies estreitas e acrobacias.' },
  { name: 'Adestrar Animais', ability: 'SAB', description: 'Acalmar animais selvagens e intuir intenções de feras.' },
  { name: 'Arcanismo', ability: 'INT', description: 'Conhecimento sobre magias, itens mágicos e planos de existência.' },
  { name: 'Atletismo', ability: 'FOR', description: 'Escalar, saltar, nadar e forçar passagens.' },
  { name: 'Enganação', ability: 'CAR', description: 'Ocultar a verdade com mentiras sutis ou disfarces verbais.' },
  { name: 'Furtividade', ability: 'DES', description: 'Mover-se sem fazer barulho e esconder-se nas sombras.' },
  { name: 'História', ability: 'INT', description: 'Conhecimento sobre eventos históricos, reinos antigos e guerras.' },
  { name: 'Intimidação', ability: 'CAR', description: 'Ameaçar ou coagir outros através de postura ostensiva.' },
  { name: 'Intuição', ability: 'SAB', description: 'Detectar mentiras e adivinhar as reais intenções de alguém.' },
  { name: 'Investigação', ability: 'INT', description: 'Procurar pistas ocultas e deduzir a partir de detalhes.' },
  { name: 'Medicina', ability: 'SAB', description: 'Estabilizar feridos moribundos e diagnosticar doenças/venenos.' },
  { name: 'Natureza', ability: 'INT', description: 'Conhecimento sobre terrenos, plantas, animais e clima.' },
  { name: 'Percepção', ability: 'SAB', description: 'Escutar conversas ocultas, avistar emboscadas e sentir perigos.' },
  { name: 'Persuasão', ability: 'CAR', description: 'Convencer outros com diplomacia, etiqueta e argumentos honestos.' },
  { name: 'Prestidigitação', ability: 'DES', description: 'Mão leve para trombadinha, nós e truques manuais.' },
  { name: 'Religião', ability: 'INT', description: 'Conhecimento sobre deuses, rituais sagrados e ordens de fé.' },
  { name: 'Sobrevivência', ability: 'SAB', description: 'Rastrear pegadas, caçar comida e guiar o grupo no mato.' },
  { name: 'Atuação', ability: 'CAR', description: 'Divertir um público com música, dança, teatro ou oratória.' },
];

export const SRD_BACKGROUNDS = [
  { name: 'Acólito', trait: 'Proficiência em Religião e Intuição.' },
  { name: 'Criminoso', trait: 'Proficiência em Enganação e Furtividade.' },
  { name: 'Herói do Povo', trait: 'Proficiência em Adestrar Animais e Sobrevivência.' },
  { name: 'Nobre', trait: 'Proficiência em História e Persuasão.' },
  { name: 'Sábio', trait: 'Proficiência em Arcanismo e História.' },
  { name: 'Soldado', trait: 'Proficiência em Atletismo e Intimidação.' },
];
