'use client';
import { useState } from 'react';
import { CardsHead, Empty } from '@/components/Traco';
import { Product } from '@/types';
import ProductCard from './ProductCard';

/** Vitrine pequena não precisa de busca nem de categorias. */
const FILTER_FROM = 6;

export default function ProductList({ products }: { products: Product[] }) {
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('');
  const categories = [...new Set(products.map((p) => p.category))];
  const visible = products.filter((p) => (!category || p.category === category) && p.name.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <>
      {products.length > FILTER_FROM && (
        <div className="row between" style={{ marginBottom: 20 }}>
          <div className="chips" role="group" aria-label="Categorias">
            {categories.length > 1 && ['', ...categories].map((c) => <button key={c} className="chip" aria-pressed={c === category} onClick={() => setCategory(c)}>{c || 'Tudo'}</button>)}
          </div>
          <label className="field" style={{ flex: '0 1 320px' }}><input type="search" aria-label="Buscar produtos" placeholder="Buscar produtos" value={term} onChange={(e) => setTerm(e.target.value)} /></label>
        </div>
      )}
      <CardsHead peek={visible.length > 2}>{category || 'Produtos'}</CardsHead>
      <div className="grid">{visible.map((p) => <ProductCard key={p._id} product={p} />)}</div>
      {visible.length === 0 && <Empty>Nada encontrado com esse filtro.</Empty>}
    </>
  );
}
