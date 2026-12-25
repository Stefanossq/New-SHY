'use client';
import Link from 'next/link';
import { useQuery } from 'convex/react';
import { ShoppingBag } from 'lucide-react';
import { api } from '@/convex/_generated/api';
import SiteHeader from '@/components/SiteHeader';
import { useCart } from '@/context/CartContext';

const NAV = [
  { href: '/', label: 'Loja' },
  { href: '/orders', label: 'Meus pedidos', signedIn: true },
];

export default function Header() {
  const { cartCount } = useCart();
  const isAdmin = useQuery(api.authz.amIAdmin);
  return (
    <SiteHeader nav={isAdmin ? [...NAV, { href: '/admin', label: 'Painel' }] : NAV}>
      <Link href="/cart" className="btn small" aria-label={`Carrinho, ${cartCount} ${cartCount === 1 ? 'item' : 'itens'}`}>
        <ShoppingBag size={18} /> {cartCount}
      </Link>
    </SiteHeader>
  );
}
