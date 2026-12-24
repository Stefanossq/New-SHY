'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { Id } from '@/convex/_generated/dataModel';
import { ORDER_STATUS_LABEL, formatBRL } from '@/types';
import { Cat, ScreenHead } from '@/components/Traco';

function OrderConfirmationContent() {
  const orderId = useSearchParams().get('orderId');
  const order = useQuery(api.orders.getById, orderId ? { id: orderId as Id<'sales'> } : 'skip');

  if (!orderId) return <p className="wrap page">Pedido não encontrado.</p>;
  if (order === undefined) return <p className="wrap page muted" role="status">Carregando pedido…</p>;
  if (order === null) return <p className="wrap page muted" role="status">Pedido não encontrado.</p>;

  const title =
    order.status === 'paid' || order.status === 'delivered' || order.status === 'placed'
      ? 'Pedido confirmado!'
      : order.status === 'pending_payment'
        ? 'Estamos confirmando seu pagamento…'
        : 'Pedido cancelado';

  return (
    <div className="wrap page narrow stack">
      <ScreenHead sub={ORDER_STATUS_LABEL[order.status]}>{title}</ScreenHead>
      {order.needsRefund && <p className="notice" role="status">Recebemos um pagamento que não pôde ser usado neste pedido. A loja vai devolver o valor.</p>}
      <div>
        <Cat pose={order.status === 'cancelled' ? 'dorme' : order.status === 'pending_payment' ? 'espreita' : 'alerta'} className="track-cat" />
        <div className="panel stack">
          <h3>Pedido #{order._id.substring(0, 8)}</h3>
          {order.items.map((item, idx) => (
            <div key={idx} className="row between"><span>{item.quantity}× {item.name}</span><span className="price">{formatBRL(item.price * item.quantity)}</span></div>
          ))}
          <div className="row between" style={{ borderTop: '2px dashed var(--line)', paddingTop: 16 }}><strong>Total</strong><strong className="price">{formatBRL(order.total)}</strong></div>
        </div>
      </div>
      <Link href="/orders" className="btn" style={{ justifySelf: 'start' }}>Ver meus pedidos</Link>
    </div>
  );
}

export default function OrderConfirmation() {
  return (
    <Suspense fallback={<p className="wrap page muted" role="status">Carregando…</p>}>
      <OrderConfirmationContent />
    </Suspense>
  );
}
