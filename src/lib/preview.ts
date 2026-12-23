/**
 * Prévia navegável do site gerado, em um único HTML para um iframe isolado.
 * Usa o CSS real dos templates novos (templates/_modern) e as mesmas variáveis de tema (theme.ts),
 * então cores, fontes e formas são as do projeto. Login, banco e pagamento são só encenados.
 */
import { APPS } from '../../shared/catalog';
import { CORNER_RADIUS, FONT_STYLES, isLightPalette, type Product } from '../../shared/content';
import { formatAttribute, themeVars } from '../../templates/_shared/src/lib/theme';
import { imageUrl, type Project } from './generate';
import { TEMPLATE_SOURCE } from './templates';

const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Templates antigos têm layout próprio: a prévia mostra a marca, não a tela exata. */
export const isExactPreview = (project: Project) => APPS[project.input.app].layers.includes('_modern');

const styleAttr = (project: Project): string => {
  const { palette, style } = project.studio.brand;
  const vars = themeVars({ palette, style: { font: style.font, radius: CORNER_RADIUS[style.corners], light: isLightPalette(palette) } });
  return Object.entries(vars)
    .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${v}`)
    .join(';');
};

const ACTION: Record<string, string> = { store: 'Comprar', menu: 'Adicionar', booking: 'Agendar', services: 'Orçamento' };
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
  return `<article class="card"><img src="${esc(imageUrl(project, p))}" alt=""><div class="body"><h3>${esc(p.name)}</h3><p class="muted">${esc(p.description)}</p>${
    facts ? `<ul class="facts">${facts}</ul>` : ''
  }<div class="row between"><span>${app === 'services' ? '<span class="small muted">a partir de </span>' : ''}<span class="price">${brl(p.price)}</span>${
    p.durationMinutes ? `<span class="small muted"> · ${p.durationMinutes} min</span>` : ''
  }</span><button class="btn small" data-item="${i}">${ACTION[app]}</button></div></div></article>`;
};

const catalogHtml = (project: Project): string => {
  const products = project.studio.catalog?.products ?? [];
  const groups = new Map<string, string[]>();
  products.forEach((p, i) => groups.set(p.category, [...(groups.get(p.category) ?? []), card(project, p, i)]));
  if (project.input.app === 'services' || project.input.app === 'store') {
    return `<h2 style="margin-bottom:24px">${project.input.app === 'store' ? 'Produtos' : 'Serviços'}</h2><div class="grid">${products.map((p, i) => card(project, p, i)).join('')}</div>`;
  }
  return [...groups].map(([c, cards]) => `<section style="padding:20px 0"><h2 style="margin-bottom:18px">${esc(c)}</h2><div class="grid">${cards.join('')}</div></section>`).join('');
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
  const { copy, style } = brand;
  const { heading, body } = FONT_STYLES[style.font];
  const families = [...new Set([heading, body])].map((f) => `family=${f.replace(/ /g, '+')}${f === 'Archivo Black' ? '' : ':wght@400;600;700;800'}`).join('&');
  const photos = (catalog?.products ?? []).slice(0, 3);
  const css = TEMPLATE_SOURCE['_modern/src/app/globals.css'] as string;
  const hasBag = app === 'menu' || app === 'store';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand.name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families}&display=swap"><style>${css}</style></head>
<body data-app="${app}" style="${esc(styleAttr(project))};--font-heading:'${heading}',sans-serif;font-family:'${body}',system-ui,sans-serif">
<header class="header"><div class="wrap"><a class="brand" href="#">${esc(brand.name)}</a><nav class="nav">${NAV[app].map((n) => `<a href="#" data-scroll>${n}</a>`).join('')}</nav>${
    hasBag ? '<button class="btn small" id="bag" aria-live="polite">Sacola 0</button>' : ''
  }<button class="btn ghost small">Entrar</button></div></header>
<main><section class="wrap hero"><div><h1>${esc(copy.heroTitle)}</h1><p>${esc(copy.heroSubtitle)}</p><button class="btn" data-scroll>${esc(copy.ctaLabel)}</button></div>${
    photos.length === 3 ? `<div class="mosaic">${photos.map((p) => `<img src="${esc(imageUrl(project, p))}" alt="">`).join('')}</div>` : ''
  }</section>${catalog ? `<section id="catalogo" class="wrap" style="padding-bottom:48px">${catalogHtml(project)}</section>` : ''}
<section class="about"><div class="wrap"><h2>${esc(copy.aboutTitle)}</h2><p>${esc(copy.aboutText)}</p></div></section>${extraHtml(project)}</main>
<footer class="footer"><div class="wrap row between"><span>${esc(brand.name)}</span><span class="small">${esc(brand.tagline)}</span></div></footer>
${features.includes('assistant') ? '<button class="btn fab">Tirar dúvida</button>' : ''}<script>${SCRIPT}</script></body></html>`;
};
