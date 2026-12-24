"use client";
import { ReactNode, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { Cat, Empty, ScreenHead } from "@/components/Traco";
import { SITE } from "@/lib/site";
import { api } from "@/convex/_generated/api";

/** Só mostra o painel a administradores. A regra de verdade está no backend (requireAdmin). */
export function AdminGate({ children }: { children: ReactNode }) {
  const isAdmin = useQuery(api.authz.amIAdmin);
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading || isAdmin === undefined) return <p className="wrap page muted" role="status">Carregando…</p>;
  if (!isAuthenticated) {
    return (
      <div className="wrap page narrow">
        <Empty action={<SignInButton mode="modal"><button className="btn">Entrar</button></SignInButton>}>Entre na sua conta para abrir o painel.</Empty>
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="wrap page narrow stack">
        <h1>Acesso restrito</h1>
        <p className="muted">Para liberar esta conta, rode no projeto: <code>npm run setup -- --admin seu@email.com</code></p>
      </div>
    );
  }
  return <>{children}</>;
}

/** Painel: perfil e menu à esquerda, trabalho à direita. */
export function Tabs({ tabs }: { tabs: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="admin">
      <aside className="side">
        <span className="avatar"><Cat pose="espia" /></span>
        <strong>{SITE.name}</strong>
        <nav className="side-menu" aria-label="Seções do painel">
          {tabs.map((t, i) => (
            <button key={t.label} aria-current={i === active ? "true" : undefined} onClick={() => setActive(i)}>{t.label}</button>
          ))}
        </nav>
        <Cat pose="dorme" />
      </aside>
      <div className="stack" style={{ minWidth: 0 }}>
        <ScreenHead>{tabs[active].label}</ScreenHead>
        {tabs[active].content}
      </div>
    </div>
  );
}
