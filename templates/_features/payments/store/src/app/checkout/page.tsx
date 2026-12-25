'use client';
import { useState, FormEvent } from 'react';
import { useAction, useMutation } from 'convex/react';
import { RedirectToSignIn, useUser } from '@clerk/nextjs';
import { Lock } from 'lucide-react';
import { api } from '@/convex/_generated/api';
import { errorText } from '@/lib/errors';
import { useCart } from '@/context/CartContext';
import ShippingForm, { emptyAddress, type ShippingAddress } from '@/components/ShippingForm';
import OrderSummary from '@/components/OrderSummary';
import { Empty, ScreenHead } from '@/components/Traco';

/**
 * Checkout com Stripe: o pedido é criado no servidor (preços do banco),
 * e o cliente é levado à página de pagamento do Stripe. Dados de cartão
 * nunca passam por este site.
 */
export default function CheckoutPage() {
  const { cart, isLoading } = useCart();
  const { isSignedIn, isLoaded, user } = useUser();
  const createOrder = useMutation(api.orders.createFromCart);
  const createCheckout = useAction(api.stripe.createCheckout);
  // O login chega depois da primeira renderização: o nome só é fixado quando a pessoa edita.
  const [edited, setShipping] = useState<ShippingAddress | null>(null);
  const shipping = edited ?? emptyAddress(user?.fullName ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isLoaded) return null;
  if (!isSignedIn) return <RedirectToSignIn />;
  if (isLoading) return <p className="wrap page muted" role="status">Carregando…</p>;
  // Depois de enviado o carrinho esvazia; a tela de confirmação já está abrindo.
  if (cart.length === 0 && !loading) return <div className="wrap page"><Empty>Seu carrinho está vazio.</Empty></div>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const orderId = await createOrder({ shippingAddress: shipping });
      const url = await createCheckout({ orderId });
      window.location.assign(url);
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  return (
    <div className="wrap page stack" style={{ gap: 28 }}>
      <ScreenHead>Finalizar compra</ScreenHead>
      <div className="detail" style={{ alignItems: 'start' }}>
        <form onSubmit={submit} className="stack">
          <ShippingForm value={shipping} onChange={setShipping} />
          <h2 style={{ marginTop: 12 }}>Pagamento</h2>
          <p className="muted">Você será levado ao ambiente seguro do Stripe para pagar.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit" className="btn" disabled={loading}>
            {loading ? 'Redirecionando…' : 'Ir para o pagamento'}
          </button>
          <div className="row small muted">
            <Lock size={14} /> Pagamento processado pelo Stripe
          </div>
        </form>
        <OrderSummary cart={cart} />
      </div>
    </div>
  );
}
