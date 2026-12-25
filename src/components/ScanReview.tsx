import { useState } from 'react';
import { X } from 'lucide-react';
import type { Catalog, Product } from '../../shared/content';
import { itemKey, type PhotoScan } from '../../shared/scan';
import { Notice } from './ui';

/** Aceita "1.250,00", "32,5" e "32.5". */
const parsePrice = (text: string) => Math.round(Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text) * 100) / 100;
const showPrice = (price: number) => price.toFixed(2).replace('.', ',');

const PriceInput = ({ item, onChange }: { item: Product; onChange: (price: number) => void }) => {
  const [text, setText] = useState(showPrice(item.price));
  const commit = () => {
    const price = parsePrice(text);
    if (price > 0 && price !== item.price) onChange(price);
    setText(showPrice(price > 0 ? price : item.price));
  };
  return (
    <span className="flex items-center gap-1 text-lg">
      R$
      <input aria-label={`Preço de ${item.name}`} inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} className="w-20 rounded-lg border-2 border-line bg-transparent px-2 py-1 text-right" />
    </span>
  );
};

/** Resultado da leitura que a tela precisa além do catálogo. */
export type ScanInfo = Pick<PhotoScan, 'unpriced' | 'doubts' | 'checked'> & { photoUrl: string };

/** O que o gato leu na foto, para a pessoa conferir e corrigir antes de montar. */
export default function ScanReview({ catalog, info, onChange, onInfo }: {
  catalog: Catalog;
  info: ScanInfo;
  onChange: (catalog: Catalog | undefined) => void;
  onInfo: (info: ScanInfo) => void;
}) {
  const { unpriced, doubts, checked, photoUrl } = info;
  // A linha é identificada pela posição original: nomes podem se repetir na lista.
  const [rows] = useState(() => new Map(catalog.products.map((p, i) => [p, i])));
  const update = (products: Product[]) => onChange(products.length ? { ...catalog, products } : undefined);
  const edit = (item: Product, patch: Partial<Product>) => {
    const next = { ...item, ...patch };
    rows.set(next, rows.get(item)!);
    update(catalog.products.map((p) => (p === item ? next : p)));
    // Definir o preço resolve a dúvida; mudar só o nome a leva junto.
    if (patch.price !== undefined) settle(item);
    else onInfo({ ...info, doubts: doubts.map((d) => (d.key === itemKey(item) ? { ...d, key: itemKey(next), name: next.name } : d)) });
  };
  const settle = (item: Product) => onInfo({ ...info, doubts: doubts.filter((d) => d.key !== itemKey(item)) });
  const remove = (item: Product) => {
    settle(item);
    update(catalog.products.filter((p) => p !== item));
  };
  return (
    <section aria-labelledby="scan" className={`grid grid-cols-[minmax(0,1fr)] gap-8 lg:col-span-2 ${photoUrl ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}`}>
      {photoUrl && <img src={photoUrl} alt="Foto enviada" className="max-h-[560px] w-full rounded-2xl border-2 border-line object-contain" />}
      <div>
      <h2 id="scan" className="gp-title text-3xl">O que li na sua foto</h2>
      <p className="mt-1 text-lg text-cream-2">Nomes e preços são os seus. Compare com a foto e toque para corrigir.</p>
      {!checked && <div className="mt-4"><Notice tone="warning">Não consegui fazer a segunda leitura dos preços. Confira todos com a foto.</Notice></div>}
      <ul className="mt-4 max-h-[460px] overflow-y-auto rounded-2xl border-2 border-line px-4">
        {catalog.products.map((item, i) => (
          <li key={rows.get(item)} className="border-b-2 border-dashed border-line py-2 last:border-0">
            {item.category !== catalog.products[i - 1]?.category && <span className="block pt-1 text-base text-lav-soft">{item.category}</span>}
            <span className="flex items-center gap-3">
              <input
                aria-label={`Nome do item ${i + 1}`}
                defaultValue={item.name}
                maxLength={80}
                onBlur={(e) => {
                  const name = e.target.value.trim();
                  if (!name) e.target.value = item.name;
                  else if (name !== item.name) edit(item, { name });
                }}
                className="min-w-0 flex-1 rounded-lg border-2 border-transparent bg-transparent py-1 text-lg hover:border-line focus:border-line"
              />
              <PriceInput key={item.price} item={item} onChange={(price) => edit(item, { price })} />
              <button type="button" aria-label={`Tirar ${item.name}`} onClick={() => remove(item)} className="p-1 text-muted hover:text-cream"><X className="h-5 w-5" /></button>
            </span>
            {doubts.filter((d) => d.key === itemKey(item)).map((d) => (
              <span key={d.key} className="flex flex-wrap items-center gap-2 pb-1 text-base text-warn">
                {d.prices.length > 1 ? 'Li dois valores. Qual está no papel?' : 'Li este valor só uma vez. Está certo?'}
                {[...new Set(d.prices)].map((price) => (
                  <button key={price} type="button" onClick={() => edit(item, { price })} className="rounded-full border-2 border-warn px-3 py-0.5 text-cream">R$ {showPrice(price)}</button>
                ))}
              </span>
            ))}
          </li>
        ))}
      </ul>
      {unpriced.length > 0 && (
        <div className="mt-4"><Notice tone="warning">Não consegui ler o preço e deixei de fora: {unpriced.join(', ')}. Dá para incluir depois, no painel do app.</Notice></div>
      )}
      </div>
    </section>
  );
}
