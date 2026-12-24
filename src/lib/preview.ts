/**
 * Prévia navegável do site gerado, em um único HTML para um iframe isolado.
 * Usa o CSS real dos apps gerados (traco.css), as mesmas variáveis de tema (theme.ts) e o mesmo gato,
 * então o que aparece aqui é o que sai no projeto. Login, banco e pagamento são só encenados.
 */
import { APPS } from '../../shared/catalog';
import type { Product } from '../../shared/content';
import { paletteOf } from '../../shared/moods';
import { formatAttribute, themeVars } from '../../templates/_shared/src/lib/theme';
import { imageUrl, type Project } from './generate';
import { TEMPLATE_SOURCE } from './templates';

const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Blog e planejador têm conteúdo próprio (posts, roteiros): a prévia mostra a abertura e a marca. */
export const isExactPreview = (project: Project) => Boolean(APPS[project.input.app].catalog);

const styleAttr = (project: Project): string => {
  const vars = themeVars({ palette: paletteOf(project.studio.brand) });
  return Object.entries(vars)
    .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${v}`)
    .join(';');
};

const cat = (pose: string, className = '') => {
  const file = TEMPLATE_SOURCE[`_shared/public/gato/${pose}.webp`] as { base64: string };
  return `<img src="data:image/webp;base64,${file.base64}" alt="" class="cat ${className}">`;
};
// Mesmos desenhos de templates/_shared/src/components/Traco.tsx.
const PAW =
  '<svg viewBox="0 0 64 64" class="paw" fill="currentColor" aria-hidden="true"><path d="M32 33c8 0 15 7 15 14 0 5-4 8-8 7-3-.6-4.5-1.6-7-1.6S28 53.4 25 54c-4 1-8-2-8-7 0-7 7-14 15-14z"/><ellipse cx="13" cy="29" rx="5.6" ry="7.4" transform="rotate(-24 13 29)"/><ellipse cx="24" cy="15" rx="6" ry="8.2" transform="rotate(-8 24 15)"/><ellipse cx="40" cy="15" rx="6" ry="8.2" transform="rotate(8 40 15)"/><ellipse cx="51" cy="29" rx="5.6" ry="7.4" transform="rotate(24 51 29)"/></svg>';
const hill = (className: string) =>
  `<svg viewBox="0 0 1440 120" preserveAspectRatio="none" class="${className}" aria-hidden="true"><path fill="currentColor" d="M0 62C60 34 122 30 180 50 236 22 330 20 398 54 470 40 520 46 566 66 690 40 830 34 960 44 1130 20 1300 14 1440 8V120H0Z"/></svg>`;
const cardsHead = (title: string, peek: boolean) =>
  `<div class="cards-head"><div class="screen-head">${PAW}<div><h2>${esc(title)}</h2></div></div>${peek ? cat('espia') : ''}</div>`;

const ACTION: Record<string, string> = { store: 'Adicionar', menu: 'Adicionar', booking: 'Agendar', services: 'Orçamento' };
const NAV: Record<string, string[]> = {
  store: ['Loja', 'Meus pedidos'],
  menu: ['Cardápio', 'Meus pedidos'],
  booking: ['Serviços', 'Agendar'],
  services: ['Serviços', 'Pedir orçamento'],
  blog: ['Posts', 'Recomendações'],
  travel: ['Planejar', 'Meus roteiros'],
};

const card = (project: Project, p: Product, i: number) => {
  const { app } = project.input;
  const facts = (project.studio.catalog?.fields ?? []).map((f) => `<li>${esc(f.label)}: ${esc(formatAttribute(f, p.attributes[f.key]))}</li>`).join('');
  return `<article class="card"><div class="card-in"><span class="shot"><img src="${esc(imageUrl(project, p))}" alt=""></span><div class="body"><h3>${esc(p.name)}</h3><p class="muted">${esc(p.description)}</p>${
    facts ? `<ul class="facts">${facts}</ul>` : ''
  }<div class="row between"><span>${app === 'services' ? '<span class="small muted">a partir de </span>' : ''}<span class="price">${brl(p.price)}</span>${
    p.durationMinutes ? `<span class="small muted"> · ${p.durationMinutes} min</span>` : ''
  }</span><button class="btn small" data-item="${i}">${ACTION[app]}</button></div></div></div></article>`;
};

const catalogHtml = (project: Project): string => {
  const products = project.studio.catalog?.products ?? [];
  const groups = new Map<string, string[]>();
  products.forEach((p, i) => groups.set(p.category, [...(groups.get(p.category) ?? []), card(project, p, i)]));
  if (project.input.app === 'services' || project.input.app === 'store') {
    return `${cardsHead(project.input.app === 'store' ? 'Produtos' : 'Serviços', products.length > 2)}<div class="grid">${products.map((p, i) => card(project, p, i)).join('')}</div>`;
  }
  return [...groups].map(([c, cards], i) => `<section style="padding:20px 0">${cardsHead(c, i === 0 && cards.length > 2)}<div class="grid">${cards.join('')}</div></section>`).join('');
};

const extraHtml = (project: Project): string => {
  if (project.input.app === 'booking') {
    const slots = ['09:00', '09:30', '10:30', '11:00', '13:30', '15:00', '16:30'];
    return `<section class="section wrap" id="agenda"><h2>Dia e horário</h2><p class="muted" id="service" style="margin-bottom:14px">Escolha um serviço acima.</p><div class="row">${slots
      .map((s) => `<button class="chip price" data-slot aria-pressed="false">${s}</button>`)
      .join('')}</div><p id="booked" class="notice" style="margin-top:18px" hidden></p></section>`;
  }
  if (project.input.app === 'services') {
    return `<section class="section wrap narrow stack" id="orcamento"><h2>Pedir orçamento</h2><label class="field">Serviço<select id="pick">${(project.studio.catalog?.products ?? [])
      .map((p) => `<option>${esc(p.name)}</option>`)
      .join('')}</select></label><label class="field">O que você precisa?<textarea></textarea></label><button class="btn" id="quote" style="justify-self:start">Enviar pedido</button><p class="notice" id="sent" hidden>Pedido enviado. No projeto real ele chega no seu funil, em Painel.</p></section>`;
  }
  return '';
};

const SCRIPT = `
const $ = (s) => document.querySelector(s);
const app = document.body.dataset.app;
let bag = 0;
const target = app === 'booking' ? '#agenda' : app === 'services' ? '#orcamento' : null;
document.addEventListener('click', (e) => {
  const el = e.target.closest('button, a');
  if (!el) return;
  e.preventDefault();
  if (el.dataset.scroll !== undefined) ($(app === 'store' || app === 'menu' ? '#catalogo' : target) || $('#catalogo') || $('.about')).scrollIntoView({ behavior: 'smooth' });
  if (el.dataset.item !== undefined) {
    const name = el.closest('.card').querySelector('h3').textContent;
    if (app === 'booking') $('#service').textContent = name;
    if (app === 'services') $('#pick').selectedIndex = Number(el.dataset.item);
    if (target) $(target).scrollIntoView({ behavior: 'smooth' });
    else { bag++; $('#bag').textContent = 'Sacola ' + bag; el.textContent = 'Na sacola'; }
  }
  if (el.dataset.slot !== undefined) {
    document.querySelectorAll('[data-slot]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    $('#booked').hidden = false;
    $('#booked').textContent = 'Horário das ' + el.textContent + ' escolhido. No projeto real, ele some da agenda para as outras pessoas na hora.';
  }
  if (el.id === 'quote') $('#sent').hidden = false;
});`;

export const previewHtml = (project: Project): string => {
  const { app, features } = project.input;
  const { brand, catalog } = project.studio;
  const { copy } = brand;
  const css = TEMPLATE_SOURCE['_shared/src/app/traco.css'] as string;
  const hasBag = app === 'menu' || app === 'store';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand.name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gochi+Hand&family=Patrick+Hand&display=swap" media="print" onload="this.media='all'"><style>${css}</style></head>
<body data-app="${app}" style="${esc(styleAttr(project))};--hand:'Gochi Hand',cursive;--body:'Patrick Hand',cursive;font-family:var(--body)">
<header class="header"><div class="wrap"><a class="brand" href="#">${PAW} <span>${esc(brand.name)}</span></a><nav class="nav">${NAV[app].map((n) => `<a href="#" data-scroll>${n}</a>`).join('')}</nav>${
    hasBag ? '<button class="btn small" id="bag" aria-live="polite">Sacola 0</button>' : ''
  }<button class="btn ghost small">Entrar</button></div></header>
<main><section class="scene"><div class="wrap"><div class="scene-copy"><h1>${esc(copy.heroTitle)}</h1><p>${esc(copy.heroSubtitle)}</p><div class="row"><button class="btn" data-scroll>${esc(copy.ctaLabel)}</button></div></div></div>${hill('scene-hill')}${cat('espreita', 'scene-cat')}</section>${catalog ? `<section id="catalogo" class="wrap" style="padding-top:40px">${catalogHtml(project)}</section>` : ''}
${extraHtml(project)}<section class="section about"><div class="wrap">${cat('alerta')}<div><h2>${esc(copy.aboutTitle)}</h2><p>${esc(copy.aboutText)}</p></div></div></section></main>
${hill('foot-hill')}<footer class="footer"><div class="wrap row between"><span class="brand">${PAW} ${esc(brand.name)}</span><span>${esc(brand.tagline)}</span></div></footer>
${features.includes('assistant') ? '<button class="btn lav fab">Tirar dúvida</button>' : ''}<script>${SCRIPT}</script></body></html>`;
};
