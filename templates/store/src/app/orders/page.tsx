'use client';
import Link from 'next/link';
import { useQuery } from 'convex/react';
import { RedirectToSignIn, useUser } from '@clerk/nextjs';
import { api } from '@/convex/_generated/api';
import { Empty, ScreenHead } from '@/components/Traco';
import { ORDER_STATUS_LABEL, formatBRL } from '@/types';

export default function OrdersPage() {
  const { isLoaded, isSignedIn } = useUser();
  const orders = useQuery(api.orders.mine, isSignedIn ? {} : 'skip');

  if (!isLoaded) return null;
  if (!isSignedIn) return <RedirectToSignIn />;
  return (
    <div className="wrap page narrow stack">
      <ScreenHead>Meus pedidos</ScreenHead>
      {orders === undefined && <p className="muted" role="status">Carregando…</p>}
      {orders?.length === 0 && <Empty action={<Link href="/" className="btn">Ver produtos</Link>}>Você ainda não fez pedidos.</Empty>}
      <ul className="list">
        {orders?.map((order) => (
          <li key={order._id}>
            <Link href={`/order-confirmation?orderId=${order._id}`} className="panel row between">
              <span>
                <strong>Pedido #{order._id.substring(0, 8)}</strong>
                <span className="small muted" style={{ display: 'block' }}>{new Date(order._creationTime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>
              </span>
              <span className="row"><span className="badge">{ORDER_STATUS_LABEL[order.status]}</span><span className="price">{formatBRL(order.total)}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
