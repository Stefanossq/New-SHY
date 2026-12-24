/**
 * Ilustrações do traço Gato Pingado: contorno de tinta, cores do clima e o morro no pé da cena.
 * São desenhadas uma vez, aqui, e coloridas por cálculo. O curador só escolhe qual combina com
 * cada item; nenhuma imagem precisa ser gerada para o projeto nascer ilustrado.
 */
import type { AppId } from './catalog';
import { INK, mix, type Palette } from './moods';

interface Ink {
  /** cor do clima */ a: string;
  /** clara */ l: string;
  /** escura */ m: string;
  /** creme */ c: string;
}
interface Motif {
  label: string;
  /** Radicais procurados no nome e na categoria do item, sem acento. */
  words: string;
  draw: (k: Ink) => string;
}

const S = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d: string, fill: string) => `<path d="${d}" fill="${fill}" ${S}/>`;
const r = (x: number, y: number, w: number, h: number, rx: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${S}/>`;
const c = (x: number, y: number, rad: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${S}/>`;
const dot = (x: number, y: number, rad: number, fill: string = INK) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}"/>`;
const l = (d: string, stroke: string = INK, w = 6) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const e = (x: number, y: number, rx: number, ry: number, rot: number, fill: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${fill}" ${S}/>`;
const g = (transform: string, inner: string) => `<g transform="${transform}">${inner}</g>`;
const steam = l('M-28,-62 q12,-14 0,-28 M0,-66 q12,-14 0,-28 M28,-62 q12,-14 0,-28');
const pawPath = (fill: string) => e(0, 34, 46, 38, 0, fill) + e(-58, -14, 18, 25, -22, fill) + e(-21, -48, 19, 28, -7, fill) + e(21, -48, 19, 28, 7, fill) + e(58, -14, 18, 25, 22, fill);

/** Cada desenho cabe em ±100 × ±90 em volta do centro. */
export const MOTIFS = {
  hamburguer: {
    label: 'Hambúrguer', words: 'burger burguer hamburgu smash sanduich lanche xis cheese',
    draw: (k) => r(-80, 42, 160, 32, 15, k.a) + r(-86, 20, 172, 26, 13, k.m) + p('M-82,18 h164 l-30,20 -26,-18 -30,20 -26,-20 -22,14z', k.c) + p('M-84,14 C-84,-74 84,-74 84,14 Z', k.a) + [[-38, -20], [0, -34], [38, -20], [-16, -8], [20, -6]].map(([x, y]) => e(x, y, 4, 2, -20, k.c)).join(''),
  },
  pizza: {
    label: 'Pizza', words: 'pizza calzone esfiha margherit marguerit calabres focacc',
    draw: (k) => p('M-78,-46 Q0,-78 78,-46 L0,86 Z', k.c) + p('M-90,-48 Q0,-98 90,-48 Q94,-32 78,-34 Q0,-68 -78,-34 Q-94,-32 -90,-48Z', k.a) + c(-26, -22, 14, k.a) + c(28, -14, 14, k.a) + c(2, 30, 13, k.a) + dot(4, -34, 4) + dot(-6, 6, 4),
  },
  cafe: {
    label: 'Café', words: 'cafe espresso expresso cappuccin capuccin latte torra cha mocha',
    draw: (k) => e(-4, 70, 88, 13, 0, k.l) + l('M52,-6 h10 a24,24 0 0 1 0,48 h-16', INK, 13) + p('M-66,-28 h124 v44 a48,48 0 0 1 -48,48 h-28 a48,48 0 0 1 -48,-48z', k.c) + p('M-66,-6 h124 v18 h-124z', k.a) + steam,
  },
  bebida: {
    label: 'Bebida', words: 'suco drink cerveja chope refri limonad agua coquetel caipir vinho bebida milk shake vitamina',
    draw: (k) => l('M4,-30 L26,-88 h26', INK, 9) + p('M-46,-50 h92 l-12,132 h-68z', k.c) + p('M-42,-14 h84 l-9,96 h-66z', k.a) + c(46, -50, 24, k.l) + l('M46,-66 v32 M30,-50 h32', INK, 4) + r(-24, 6, 24, 24, 5, k.l) + r(2, 28, 22, 22, 5, k.l),
  },
  doce: {
    label: 'Doce', words: 'doce bolo torta cupcake brownie sobremes brigadeir confeit pudim donut chocolate cookie brulee mousse pave',
    draw: (k) => p('M-50,16 h100 l-14,68 h-72z', k.a) + l('M-20,20 l5,60 M20,20 l-5,60') + p('M-62,18 C-86,-8 -52,-28 -44,-28 C-52,-54 -12,-64 0,-84 C12,-64 52,-54 44,-28 C52,-28 86,-8 62,18Z', k.c) + c(0, -82, 11, k.a) + l('M-30,-22 l8,6 M6,-40 l9,5 M22,-6 l10,-4 M-8,-4 l10,4', k.a, 6),
  },
  pao: {
    label: 'Pão', words: 'pao paes padaria croissant baguete brioche fermentac broa',
    draw: (k) => p('M-92,30 C-104,-30 -50,-54 0,-54 C50,-54 104,-30 92,30 C88,58 -88,58 -92,30Z', k.a) + l('M-44,-34 q18,18 12,44 M-6,-40 q18,18 12,46 M32,-36 q18,16 12,42', k.c, 9),
  },
  prato: {
    label: 'Prato', words: 'prato massa salada sopa arroz feij carne frango peixe almoco jantar poke bowl risoto espaguete lasanha sushi temaki entrada principal vegan moqueca parmegiana',
    draw: (k) => c(-42, -6, 28, k.l) + c(6, -18, 32, k.c) + c(48, -4, 24, k.m) + p('M-90,4 h180 C88,54 52,76 0,76 C-52,76 -88,54 -90,4Z', k.a) + r(-34, 74, 68, 12, 6, k.a) + steam,
  },
  porcao: {
    label: 'Porção', words: 'batata frita porcao petisco salgad coxinha pastel aperitiv nugget snack',
    draw: (k) => [[-44, -46, -12], [-24, -66, -5], [-4, -52, 2], [16, -70, 5], [34, -48, 12]].map(([x, y, rot]) => g(`rotate(${rot} ${x} 20)`, r(x, y, 17, 90, 4, k.c))).join('') + p('M-60,2 Q0,26 60,2 l-14,82 h-92z', k.a) + dot(0, 50, 11, k.c),
  },
  sorvete: {
    label: 'Sorvete', words: 'sorvete gelato acai picole casquinha sundae',
    draw: (k) => p('M-40,2 L0,92 L40,2z', k.l) + l('M-22,8 L10,66 M22,8 L-10,66', INK, 4) + c(-26, -14, 32, k.a) + c(26, -14, 32, k.c) + c(0, -52, 32, k.m) + dot(-10, -62, 4, k.c) + dot(10, -48, 4, k.c),
  },
  tesoura: {
    label: 'Tesoura', words: 'corte cabelo tesoura penteado escova mecha tintura salao costura',
    draw: (k) => l('M-46,52 m-24,0 a24,24 0 1 0 48,0 a24,24 0 1 0 -48,0', INK, 20) + l('M-46,52 m-24,0 a24,24 0 1 0 48,0 a24,24 0 1 0 -48,0', k.a, 9) + l('M46,52 m-24,0 a24,24 0 1 0 48,0 a24,24 0 1 0 -48,0', INK, 20) + l('M46,52 m-24,0 a24,24 0 1 0 48,0 a24,24 0 1 0 -48,0', k.a, 9) + p('M-34,34 L30,-88 Q46,-74 38,-54 L-14,42z', k.c) + p('M34,34 L-30,-88 Q-46,-74 -38,-54 L14,42z', k.l) + dot(0, 4, 6),
  },
  barba: {
    label: 'Barba', words: 'barba bigode barbear navalha toalha',
    draw: (k) => `<path d="M0,-34 C-20,-62 -62,-58 -96,-14 C-66,-20 -54,10 -22,-2 C-10,-6 0,-16 0,-16 C0,-16 10,-6 22,-2 C54,10 66,-20 96,-14 C62,-58 20,-62 0,-34Z" fill="${INK}"/>` + r(-78, 26, 156, 20, 9, k.a) + [-64, -44, -24, -4, 16, 36, 56].map((x) => r(x, 42, 9, 34, 3, k.a)).join(''),
  },
  esmalte: {
    label: 'Esmalte', words: 'unha esmalt manicure pedicure alongament maqui batom sobrancelh cilio',
    draw: (k) => r(-20, -90, 40, 86, 12, INK) + r(-40, -4, 80, 86, 20, k.a) + l('M-20,18 v34', k.c, 9) + l('M-6,-74 v40', k.m, 6),
  },
  spa: {
    label: 'Relaxar', words: 'massag spa relax facial pele limpeza terapia yoga pilates estetic drenag depila banho aroma',
    draw: (k) => e(-52, 20, 20, 50, -58, k.l) + e(52, 20, 20, 50, 58, k.l) + e(-30, -4, 22, 56, -30, k.a) + e(30, -4, 22, 56, 30, k.a) + e(0, -14, 24, 62, 0, k.c) + l('M-90,70 q22,-14 45,0 t45,0 t45,0 t45,0'),
  },
  saude: {
    label: 'Saúde', words: 'saude consulta clinic medic nutri psicolog fisio dent exame avaliac',
    draw: (k) => p('M0,80 C-110,8 -96,-72 -44,-72 C-18,-72 -4,-54 0,-40 C4,-54 18,-72 44,-72 C96,-72 110,8 0,80Z', k.a) + l('M-78,2 h38 l16,-28 24,56 18,-38 8,10 h48', k.c, 8),
  },
  treino: {
    label: 'Treino', words: 'treino academia muscul funcional personal fitness luta crossfit corrida',
    draw: (k) => r(-92, -8, 184, 16, 6, k.c) + r(-84, -40, 24, 80, 9, k.l) + r(60, -40, 24, 80, 9, k.l) + r(-60, -62, 28, 124, 10, k.a) + r(32, -62, 28, 124, 10, k.a),
  },
  pata: {
    label: 'Pet', words: 'pet cao cachorr gato tosa veterinar racao coleira', draw: (k) => pawPath(k.a),
  },
  camiseta: {
    label: 'Camiseta', words: 'camiset camisa blusa vestido roupa moletom jaqueta calca moda saia body bermuda',
    draw: (k) => p('M-42,-72 Q0,-44 42,-72 L88,-48 L104,-6 L70,8 L62,-6 L62,80 L-62,80 L-62,-6 L-70,8 L-104,-6 L-88,-48Z', k.a) + l('M-42,-72 Q0,-30 42,-72') + g('translate(0 22) scale(.34)', pawPath(k.c)),
  },
  tenis: {
    label: 'Calçado', words: 'tenis sapato sandalia bota calcad chinelo sneaker',
    draw: (k) => p('M-92,42 V-34 Q-66,-18 -46,-46 L6,-8 Q22,8 62,10 Q96,14 96,42Z', k.a) + r(-98, 36, 198, 24, 12, k.c) + l('M-26,-32 l-14,18 M-6,-18 l-14,18 M12,-4 l-12,16', k.c, 7) + l('M-92,8 h30'),
  },
  bolsa: {
    label: 'Bolsa', words: 'bolsa mochila sacola carteira acessor ecobag necessaire',
    draw: (k) => l('M-34,-18 v-22 a34,34 0 0 1 68,0 v22', INK, 18) + l('M-34,-18 v-22 a34,34 0 0 1 68,0 v22', k.c, 7) + p('M-66,-26 h132 l14,108 h-160z', k.a) + p('M-66,-26 h132 l6,42 Q0,46 -72,16z', k.l) + dot(0, 32, 8),
  },
  joia: {
    label: 'Joia', words: 'joia anel brinco colar pulseir prata ouro semijoia alianca relogio',
    draw: (k) => p('M-82,-24 L-46,-64 H46 L82,-24 L0,76z', k.a) + p('M-34,-24 L0,-64 L34,-24 L0,76z', k.c) + l('M-82,-24 H82') + l('M-98,-62 l-10,-10 M98,-62 l10,-10 M0,-84 v-10'),
  },
  livro: {
    label: 'Livro', words: 'livro caderno agenda papelar apostil revista planner ebook sebo',
    draw: (k) => p('M0,-30 Q-50,-66 -102,-40 V66 Q-50,44 0,74 Q50,44 102,66 V-40 Q50,-66 0,-30Z', k.a) + p('M0,-38 Q-44,-68 -88,-48 V50 Q-44,34 0,60z', k.c) + p('M0,-38 Q44,-68 88,-48 V50 Q44,34 0,60z', k.c) + l('M-68,-26 q24,-6 48,6 M-68,0 q24,-6 48,6 M68,-26 q-24,-6 -48,6 M68,0 q-24,-6 -48,6', k.a, 6),
  },
  planta: {
    label: 'Planta', words: 'planta flor vaso jardim suculent muda buque folha paisag',
    draw: (k) => l('M0,30 V-40') + e(-34, -26, 20, 42, -48, k.l) + e(34, -30, 20, 42, 48, k.l) + e(0, -54, 20, 38, 0, k.a) + r(-54, 18, 108, 20, 8, k.c) + p('M-44,38 h88 l-12,48 h-64z', k.c),
  },
  casa: {
    label: 'Casa', words: 'casa decor movel sofa luminar imovel imobili arquitet interior reforma quarto faxina',
    draw: (k) => r(40, -72, 20, 44, 3, k.m) + r(-68, -10, 136, 92, 6, k.c) + p('M-100,2 L0,-80 L100,2 L84,16 L0,-52 L-84,16z', k.a) + r(-18, 30, 36, 52, 5, k.a) + r(30, 22, 26, 26, 4, k.l) + r(-56, 22, 26, 26, 4, k.l),
  },
  celular: {
    label: 'Eletrônico', words: 'celular smartphone fone eletronic gadget capinha carregador app aplicativ game console caixa-de-som tablet',
    draw: (k) => r(-46, -88, 92, 176, 18, k.c) + r(-34, -66, 68, 124, 6, k.a) + l('M-10,-78 h20', INK, 5) + dot(0, 74, 6) + g('translate(0 -4) scale(.4)', pawPath(k.c)),
  },
  camera: {
    label: 'Fotografia', words: 'foto camera ensaio filmag video casament retrato album',
    draw: (k) => p('M-32,-40 l14,-28 h38 l14,28z', k.m) + r(-90, -42, 180, 118, 20, k.a) + c(0, 18, 42, k.c) + c(0, 18, 24, k.m) + dot(-8, 10, 7, k.c) + r(54, -26, 22, 14, 5, k.c),
  },
  ferramenta: {
    label: 'Conserto', words: 'conserto manutenc eletric hidraul encanad marcen instalac montagem oficina reparo pintura ferrament troca revisao',
    draw: (k) => g('rotate(38)', r(-13, 16, 26, 70, 11, k.a) + r(-5, -66, 10, 82, 2, k.c) + r(-9, -86, 18, 22, 3, k.c)) + g('rotate(-38)', r(-9, -34, 18, 122, 7, k.l) + p('M-44,-74 h74 q18,4 22,28 h-22 v10 h-74z', k.m)),
  },
  laptop: {
    label: 'Digital', words: 'site web design digital software sistema marketing social midia trafego identidade logo marca desenvolv dados',
    draw: (k) => r(-82, -70, 164, 114, 14, k.c) + r(-68, -56, 136, 84, 5, k.a) + p('M-106,44 h212 l-12,24 h-188z', k.c) + l('M-50,-32 l-0,0 M-50,-34 h44 M-50,-14 h70 M-50,6 h34', k.c, 7) + g('translate(42 -26) scale(.22)', pawPath(k.c)),
  },
  documento: {
    label: 'Documento', words: 'contrat juridic advog contab consultor document imposto planej projeto laudo assessor proposta diagnostic',
    draw: (k) => g('rotate(-5)', r(-62, -84, 124, 164, 10, k.c) + r(-42, -64, 50, 12, 4, k.a) + l('M-40,-30 h80 M-40,-8 h80 M-40,14 h46', k.l, 7)) + c(40, 50, 28, k.a) + l('M28,50 l9,10 17,-19', k.c, 8),
  },
  aula: {
    label: 'Aula', words: 'aula curso ensino idioma ingles mentoria workshop escola treinament palestra reforco',
    draw: (k) => p('M-56,-6 v46 q56,38 112,0 v-46z', k.a) + p('M0,-64 L104,-20 L0,24 L-104,-20z', k.c) + l('M0,-20 L72,-6 v52') + e(72, 54, 9, 15, 0, k.a),
  },
  festa: {
    label: 'Festa', words: 'festa evento aniversar buffet balao decorac dj show cerimon',
    draw: (k) => l('M-40,2 Q-20,44 0,88 M34,-10 Q14,40 0,88 M2,30 V88', INK, 4) + e(-42, -34, 32, 40, -8, k.a) + e(38, -46, 32, 40, 8, k.l) + e(0, -8, 32, 40, 0, k.c) + l('M-54,-50 q4,-10 12,-12', k.c, 6),
  },
  carro: {
    label: 'Carro', words: 'carro auto moto lavagem polimento pneu guincho frete mudanca transporte motorista',
    draw: (k) => p('M-98,40 V6 Q-94,-8 -66,-12 L-40,-50 H30 L62,-12 Q98,-8 98,16 V40Z', k.a) + p('M-48,-14 L-30,-38 H-6 V-14z', k.c) + p('M8,-14 V-38 H24 L44,-14z', k.c) + c(-54, 42, 22, k.m) + c(54, 42, 22, k.m) + dot(-54, 42, 8, k.c) + dot(54, 42, 8, k.c),
  },
  aviao: {
    label: 'Viagem', words: 'viagem passeio roteiro aereo hotel turismo excurs trilha',
    draw: (k) => l('M-110,70 q30,-6 52,-24', k.c, 7) + g('rotate(-24)', p('M-16,-8 L-42,-66 H-20 L34,-8z', k.a) + p('M-66,-6 L-88,-36 H-72 L-48,-6z', k.a) + p('M-88,0 Q-74,-15 44,-14 Q86,-12 96,0 Q86,14 44,15 Q-74,16 -88,0Z', k.c) + p('M-16,8 L-42,66 H-20 L34,8z', k.a) + dot(62, -2, 5)),
  },
  presente: {
    label: 'Presente', words: 'presente kit caixa cesta combo cartao',
    draw: (k) => r(-72, -8, 144, 88, 8, k.a) + r(-86, -36, 172, 34, 9, k.c) + r(-13, -36, 26, 116, 2, k.l) + p('M0,-38 C-16,-92 -74,-84 -56,-52 Q-44,-38 0,-38Z', k.a) + p('M0,-38 C16,-92 74,-84 56,-52 Q44,-38 0,-38Z', k.a),
  },
} satisfies Record<string, Motif>;

export type ArtId = keyof typeof MOTIFS;
export const ART_IDS = Object.keys(MOTIFS) as ArtId[];
export const isArt = (id: unknown): id is ArtId => typeof id === 'string' && Object.hasOwn(MOTIFS, id);

const FALLBACK: Record<AppId, ArtId> = { store: 'presente', menu: 'prato', booking: 'spa', services: 'documento', blog: 'livro', travel: 'aviao' };

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Ilustração de um item: a escolhida, ou a que as palavras do nome (e depois da categoria) sugerem. */
export const artFor = (item: { name: string; category: string; art?: string }, app: AppId): ArtId => {
  if (isArt(item.art)) return item.art;
  for (const text of [item.name, item.category]) {
    const words = plain(text).split(/[^a-z0-9]+/).filter(Boolean);
    const found = ART_IDS.find((id) => (MOTIFS[id] as Motif).words.split(' ').some((stem) => words.some((w) => (stem.length < 5 ? w === stem || w === `${stem}s` : w.startsWith(stem)))));
    if (found) return found;
  }
  return FALLBACK[app];
};

const star = (x: number, y: number, s: number, fill: string) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0,-14 C2,-4 4,-2 14,0 C4,2 2,4 0,14 C-2,4 -4,2 -14,0 C-4,-2 -2,-4 0,-14Z" fill="${fill}"/>`;

/** SVG completo de uma cena. `variant` troca a luz do fundo, para itens vizinhos não ficarem iguais. */
export const artSvg = (id: ArtId, palette: Palette, variant = 0): string => {
  const { accent, background, surface } = palette;
  const cream = '#fbf5ea';
  const k: Ink = { a: accent, l: mix(accent, cream, 0.62), m: mix(accent, INK, 0.62), c: cream };
  const scenes = [
    { sky: mix(accent, cream, 0.72), sun: cream, star: INK },
    { sky: mix(cream, background, 0.08), sun: mix(accent, cream, 0.62), star: INK },
    { sky: mix(accent, background, 0.72), sun: mix(accent, cream, 0.42), star: cream },
  ];
  const s = scenes[variant % scenes.length];
  const flip = variant % 2 ? -1 : 1;
  const hill = variant % 3 === 2 ? background : surface;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="800" height="600"><title>${(MOTIFS[id] as Motif).label}</title><rect width="400" height="300" fill="${s.sky}"/><circle cx="${200 + 46 * flip}" cy="128" r="118" fill="${s.sun}"/><g transform="translate(200 150) scale(${flip} 1) translate(-200 -150)" fill="${hill}"><circle cx="16" cy="292" r="62"/><circle cx="82" cy="310" r="52"/><circle cx="330" cy="314" r="58"/><circle cx="394" cy="282" r="66"/><rect y="266" width="400" height="40"/></g>${star(200 - 138 * flip, 62, 1.1, s.star)}${star(200 + 150 * flip, 170, 0.7, s.star)}<g transform="translate(200 164)">${(MOTIFS[id] as Motif).draw(k)}</g></svg>\n`;
};
