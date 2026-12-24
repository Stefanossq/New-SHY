"use client";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import ItemCard from "@/components/ItemCard";
import { AboutSection, CardsHead, Empty, Scene } from "@/components/Traco";
import { brl, byCategory } from "@/lib/format";
import { SITE } from "@/lib/site";

const anchor = (category: string) => `c-${encodeURIComponent(category)}`;

export default function MenuPage() {
  const items = useQuery(api.catalog.list);
  const settings = useQuery(api.settings.get);
  const groups = byCategory(items ?? []);
  return (
    <>
      <Scene href="#cardapio" />
      <section id="cardapio" className="wrap" aria-label={`Cardápio de ${SITE.name}`} style={{ scrollMarginTop: 80 }}>
        {settings && (
          <p className="notice" style={{ marginTop: 40 }}>
            {settings.open
              ? `Aberto agora. Entrega ${settings.deliveryFee ? `por ${brl(settings.deliveryFee)}` : "grátis"}, em ${settings.estimate}. Pedido mínimo ${brl(settings.minimumOrder)}.`
              : "Fechado no momento. Você pode ver o cardápio, mas ainda não dá para pedir."}
          </p>
        )}
        {groups.length > 1 && (
          <nav className="chips" aria-label="Categorias" style={{ position: "sticky", top: "var(--header-h)", zIndex: 20 }}>
            {groups.map(([category]) => <a key={category} className="chip" href={`#${anchor(category)}`}>{category}</a>)}
          </nav>
        )}
        {items === undefined && <p className="muted" role="status">Carregando o cardápio…</p>}
        {items?.length === 0 && <Empty>O cardápio ainda está sendo montado. Volte logo.</Empty>}
        {groups.map(([category, list], i) => (
          <section key={category} id={anchor(category)} style={{ padding: "28px 0", scrollMarginTop: "calc(var(--header-h) + 66px)" }}>
            <CardsHead peek={i === 0 && list.length > 2}>{category}</CardsHead>
            <div className="grid">{list.map((item) => <ItemCard key={item._id} item={item} />)}</div>
          </section>
        ))}
      </section>
      <AboutSection />
    </>
  );
}
