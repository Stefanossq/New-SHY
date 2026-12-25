'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAction, useQuery } from 'convex/react';
import { SignInButton, useUser } from '@clerk/nextjs';
import { Check } from 'lucide-react';
import { api } from '@/convex/_generated/api';
import { errorText } from '@/lib/errors';
import { PLAN } from '@/lib/plan';
import Hydrated from '@/components/Hydrated';
import { Cat, ScreenHead } from '@/components/Traco';

const price = (PLAN.priceCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function PremiumContent() {
  const { isSignedIn } = useUser();
  const plan = useQuery(api.subscriptions.mine);
  const checkout = useAction(api.stripe.createSubscriptionCheckout);
  const portal = useAction(api.stripe.createBillingPortal);
  const justPaid = useSearchParams().get('status') === 'sucesso';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async (fn: () => Promise<string>) => {
    setLoading(true);
    setError(null);
    try {
      window.location.assign(await fn());
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  return (
    <div className="wrap page narrow">
      <div className="peek-panel">
        <Cat pose="espia" />
        <div className="panel stack">
          <ScreenHead>{PLAN.name}</ScreenHead>
          <p><span className="price" style={{ fontSize: '2.4rem' }}>{price}</span> por mês</p>
          <ul className="checks">
            {PLAN.benefits.map((b) => <li key={b}><span className="ck"><Check size={18} strokeWidth={3.2} /></span>{b}</li>)}
          </ul>
          {justPaid && !plan?.live && <p className="notice" role="status">Pagamento recebido. Aguardando a confirmação do Stripe…</p>}
          <div>
            {!isSignedIn ? (
              <SignInButton mode="modal"><button className="btn">Entrar para assinar</button></SignInButton>
            ) : plan === undefined ? (
              <p className="muted" role="status">Carregando…</p>
            ) : plan?.live ? (
              <div className="stack" style={{ justifyItems: 'start' }}>
                <p>{plan.premium ? 'Sua assinatura está ativa. Obrigado!' : 'O último pagamento falhou. Atualize o cartão para voltar a ter acesso.'}</p>
                <button className="btn" disabled={loading} onClick={() => go(() => portal())}>Gerenciar assinatura</button>
              </div>
            ) : justPaid ? null : (
              <button className="btn" disabled={loading} onClick={() => go(() => checkout())}>{loading ? 'Abrindo o Stripe…' : 'Assinar'}</button>
            )}
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export default function PremiumPage() {
  return (
    <Hydrated fallback={null}>
      <PremiumContent />
    </Hydrated>
  );
}
