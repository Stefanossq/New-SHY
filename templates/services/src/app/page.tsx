"use client";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import About from "@/components/About";
import Hero from "@/components/Hero";
import ItemCard from "@/components/ItemCard";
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
      <Hero href="/orcamento" items={items} />
      <section id="servicos" className="wrap" style={{ paddingBottom: 72, scrollMarginTop: 90 }}>
        <h2 style={{ marginBottom: 24 }}>Serviços</h2>
        {items === undefined && <p className="muted" role="status">Carregando os serviços…</p>}
        {items?.length === 0 && <p className="muted">Nenhum serviço ainda. Adicione em Painel, na aba Serviços.</p>}
        <div className="grid">{items?.map((item) => <ItemCard key={item._id} item={item} />)}</div>
      </section>
      <About />
      <section className="section">
        <div className="wrap">
          <h2>Como funciona</h2>
          <ol className="grid" style={{ listStyle: "none" }}>
            {STEPS.map(([title, text], i) => (
              <li key={title} style={{ borderTop: "3px solid var(--accent)", paddingTop: 16 }}>
                <h3>{i + 1}. {title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
          <p style={{ marginTop: 36 }}><Link href="/orcamento" className="btn">{SITE.copy.ctaLabel}</Link></p>
        </div>
      </section>
    </>
  );
}
