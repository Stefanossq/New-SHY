"use client";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import ItemCard from "@/components/ItemCard";
import { AboutSection, CardsHead, Empty, Scene } from "@/components/Traco";
import { SITE } from "@/lib/site";

const STEPS = [
  ["Conte o que precisa", "Um formulário curto, sem cadastro."],
  ["Receba a proposta", "Respondemos no contato que você deixar, com valor e prazo."],
  ["Combinado, começamos", "Você sabe o que vai acontecer em cada etapa."],
];

export default function HomePage() {
  const items = useQuery(api.catalog.list);
  return (
    <>
      <Scene href="/orcamento" />
      <section id="servicos" className="wrap" style={{ paddingTop: 40, scrollMarginTop: 90 }}>
        <CardsHead peek={!!items && items.length > 2}>Serviços</CardsHead>
        {items === undefined && <p className="muted" role="status">Carregando os serviços…</p>}
        {items?.length === 0 && <Empty>A lista de serviços ainda está sendo montada. Volte logo.</Empty>}
        <div className="grid">{items?.map((item) => <ItemCard key={item._id} item={item} />)}</div>
      </section>
      <section className="section">
        <div className="wrap">
          <h2>Como funciona</h2>
          <ol className="grid" style={{ listStyle: "none" }}>
            {STEPS.map(([title, text], i) => (
              <li key={title} className="panel stack" style={{ gap: 8 }}>
                <span className="badge" style={{ justifySelf: "start" }}>{i + 1}</span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
          <p style={{ marginTop: 36 }}><Link href="/orcamento" className="btn">{SITE.copy.ctaLabel}</Link></p>
        </div>
      </section>
      <AboutSection />
    </>
  );
}
