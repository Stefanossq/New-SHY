"use client";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import About from "@/components/About";
import Hero from "@/components/Hero";
import ItemCard from "@/components/ItemCard";
import { brl, byCategory } from "@/lib/format";
import { SITE } from "@/lib/site";

const anchor = (category: string) => `c-${encodeURIComponent(category)}`;

export default function MenuPage() {
  const items = useQuery(api.catalog.list);
  const settings = useQuery(api.settings.get);
  const groups = byCategory(items ?? []);
  return (
    <>
      <Hero href="#cardapio" items={items} />
      <section id="cardapio" className="wrap" aria-label={`Cardápio de ${SITE.name}`} style={{ scrollMarginTop: 80 }}>
        {settings && (
          <p className="notice">
            {settings.open
              ? `Aberto agora. Entrega ${settings.deliveryFee ? `por ${brl(settings.deliveryFee)}` : "grátis"}, em ${settings.estimate}. Pedido mínimo ${brl(settings.minimumOrder)}.`
              : "Fechado no momento. Você pode ver o cardápio, mas ainda não dá para pedir."}
          </p>
        )}
        {groups.length > 1 && (
          <nav className="chips" aria-label="Categorias" style={{ position: "sticky", top: 68, zIndex: 20, background: "var(--bg-main)" }}>
            {groups.map(([category]) => <a key={category} className="chip" href={`#${anchor(category)}`}>{category}</a>)}
          </nav>
        )}
        {items === undefined && <p className="muted" role="status">Carregando o cardápio…</p>}
        {items?.length === 0 && <p className="muted">O cardápio ainda está vazio. Adicione pratos em Painel, na aba Cardápio.</p>}
        {groups.map(([category, list]) => (
          <section key={category} id={anchor(category)} style={{ padding: "28px 0", scrollMarginTop: 130 }}>
            <h2 style={{ marginBottom: 18 }}>{category}</h2>
            <div className="grid">{list.map((item) => <ItemCard key={item._id} item={item} />)}</div>
          </section>
        ))}
      </section>
      <About />
    </>
  );
}
