/**
 * Climas: as combinações de cor prontas do traço Gato Pingado.
 *
 * O desenho (botões, cartões, letras, layouts e o gato) é sempre o mesmo e fica nos templates;
 * o clima só muda a luz da cena. A IA escolhe um destes, nunca inventa cores, então todo projeto
 * nasce legível e com a mesma assinatura.
 */

export interface Palette {
  /** Fundo da página (noite). */
  background: string;
  /** Painéis e campos sobre o fundo. */
  surface: string;
  /** Creme: texto principal, botões e cartões. */
  text: string;
  /** Texto secundário. */
  muted: string;
  /** Cor do clima: seleção, selos e ilustrações. */
  accent: string;
  /** Texto sobre a cor do clima. */
  accentText: string;
}

export const INK = '#0c0b0e';

export type MoodId = 'noturno' | 'brasa' | 'mata' | 'mare' | 'cereja' | 'mel';
export interface Mood {
  label: string;
  /** Para que tipo de negócio combina (vai para o prompt e para a tela). */
  hint: string;
  palette: Palette;
}

const mood = (label: string, hint: string, [background, surface, text, muted, accent]: string[]): Mood => ({
  label,
  hint,
  palette: { background, surface, text, muted, accent, accentText: INK },
});

export const MOODS: Record<MoodId, Mood> = {
  noturno: mood('Noturno', 'o original: lavanda e grafite; criativo, tecnologia, moda, cultura', ['#1c1a1f', '#27242b', '#f3ece0', '#a9a2b2', '#8b78f0']),
  brasa: mood('Brasa', 'laranja queimado; comida, chapa, forno, oficina, barbearia', ['#211714', '#2f211c', '#f7ecdc', '#bda598', '#f0703c']),
  mata: mood('Mata', 'verde folha; saúde, plantas, orgânicos, pets, bem-estar', ['#141c18', '#1f2a24', '#f2eedd', '#a0b1a5', '#5fbf84']),
  mare: mood('Maré', 'azul; viagem, limpeza, consultoria, clínica, educação', ['#121a24', '#1d2733', '#f0eee4', '#9dadbf', '#5aaef0']),
  cereja: mood('Cereja', 'rosa vivo; beleza, doces, festas, presentes', ['#211419', '#2f1e25', '#f9eae4', '#c1a3ad', '#f0688f']),
  mel: mood('Mel', 'amarelo quente; café, padaria, infantil, artesanato', ['#1f1b12', '#2c2719', '#f8efd8', '#b6aa8c', '#f2b63c']),
};
export const MOOD_IDS = Object.keys(MOODS) as MoodId[];
export const isMood = (id: unknown): id is MoodId => typeof id === 'string' && Object.hasOwn(MOODS, id);

/* ————————————————————————— cores ————————————————————————— */

export const HEX = /^#[0-9a-f]{6}$/i;

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Razão de contraste WCAG entre duas cores #RRGGBB (1 a 21). */
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Mistura `t` (0 a 1) de `b` em `a`. */
export const mix = (a: string, b: string, t: number): string =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

/**
 * Paleta de um clima, com a cor da marca no lugar da cor do clima quando o cliente tem uma.
 * Cor escura demais para a noite é clareada até aparecer; o texto sobre ela é sempre tinta.
 */
export const paletteOf = ({ mood: id, accent }: { mood: MoodId; accent?: string }): Palette => {
  const base = MOODS[id].palette;
  if (!accent || !HEX.test(accent)) return base;
  let color = accent.toLowerCase();
  for (let i = 0; i < 20 && contrast(color, INK) < 4.6; i++) color = mix(color, '#ffffff', 0.08);
  return { ...base, accent: color };
};
