import { CartItem, formatBRL } from '@/types';

export default function OrderSummary({ cart }: { cart: CartItem[] }) {
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <aside className="panel stack">
      <h2>Resumo</h2>
      {cart.map((item) => (
        <div key={item._id} className="row between"><span>{item.quantity}× {item.name}</span><span className="price">{formatBRL(item.price * item.quantity)}</span></div>
      ))}
      <div className="row between" style={{ borderTop: '2px dashed var(--line)', paddingTop: 16 }}><strong>Total</strong><strong className="price" style={{ fontSize: '1.9rem' }}>{formatBRL(total)}</strong></div>
      <p className="small muted">Os preços são conferidos quando você confirma o pedido.</p>
    </aside>
  );
}
