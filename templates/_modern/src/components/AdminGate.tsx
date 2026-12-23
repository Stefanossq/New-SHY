"use client";
import { ReactNode, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

/** Só mostra o painel a administradores. A regra de verdade está no backend (requireAdmin). */
export function AdminGate({ children }: { children: ReactNode }) {
  const isAdmin = useQuery(api.authz.amIAdmin);
  if (isAdmin === undefined) return <p className="wrap page muted" role="status">Carregando…</p>;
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

export function Tabs({ tabs }: { tabs: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  return (
    <>
      <div className="chips" role="tablist" aria-label="Seções do painel">
        {tabs.map((t, i) => (
          <button key={t.label} role="tab" aria-selected={i === active} className="chip" onClick={() => setActive(i)}>{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tabs[active].label} style={{ paddingTop: 16 }}>{tabs[active].content}</div>
    </>
  );
}
