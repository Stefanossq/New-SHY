'use client';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { Empty, ScreenHead } from '@/components/Traco';
import { useCart } from '@/context/CartContext';
import { formatBRL } from '@/types';

export default function CartPage() {
  const { cart, isLoading, removeFromCart, updateCartQuantity } = useCart();
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <div className="wrap page narrow stack">
      <ScreenHead>Seu carrinho</ScreenHead>
      {isLoading ? (
        <p className="muted" role="status">Carregando…</p>
      ) : cart.length === 0 ? (
        <Empty action={<Link href="/" className="btn">Ver produtos</Link>}>Seu carrinho está vazio.</Empty>
      ) : (
        <>
          <ul className="list">
            {cart.map((item) => (
              <li key={item._id} className="panel row" style={{ padding: 16 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.imageUrl || '/images/placeholder.svg'} alt="" className="thumb" />
                <div style={{ flex: 1, minWidth: 140 }}>
                  <h3>{item.name}</h3>
                  <span className="muted">{formatBRL(item.price)}</span>
                </div>
                <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                  <button className="icon-btn" aria-label={`Tirar um ${item.name}`} onClick={() => updateCartQuantity(item._id, item.quantity - 1)}><Minus size={16} /></button>
                  <span className="price" aria-live="polite">{item.quantity}</span>
                  <button className="icon-btn" aria-label={`Mais um ${item.name}`} onClick={() => updateCartQuantity(item._id, item.quantity + 1)}><Plus size={16} /></button>
                </span>
                <button className="icon-btn" aria-label={`Remover ${item.name}`} onClick={() => removeFromCart(item._id)}><Trash2 size={18} /></button>
              </li>
            ))}
          </ul>
          <div className="row between" style={{ marginTop: 12 }}>
            <span>Total <strong className="price" style={{ fontSize: '2rem' }}>{formatBRL(total)}</strong></span>
            <Link href="/checkout" className="btn">Finalizar compra</Link>
          </div>
        </>
      )}
    </div>
  );
}
