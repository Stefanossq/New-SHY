'use client';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product, formatBRL } from '@/types';

export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  return (
    <article className="card">
      <div className="card-in">
        <Link href={`/product/${product._id}`} className="shot" tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={product.imageUrl || '/images/placeholder.svg'} alt="" loading="lazy" />
        </Link>
        <div className="body">
          <h3><Link href={`/product/${product._id}`}>{product.name}</Link></h3>
          <p>{product.category}</p>
          <div className="row between">
            <span className="price">{formatBRL(product.price)}</span>
            <button className="btn small" disabled={product.stock < 1} onClick={() => addToCart(product._id)} aria-label={product.stock < 1 ? `${product.name}: esgotado` : `Adicionar ${product.name}`}>
              {product.stock < 1 ? 'Esgotado' : <><Plus size={16} /> Adicionar</>}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
