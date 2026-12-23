"use client";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import About from "@/components/About";
import Hero from "@/components/Hero";
import ItemCard from "@/components/ItemCard";
import { byCategory } from "@/lib/format";
import { clock } from "@/lib/time";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default function HomePage() {
  const items = useQuery(api.catalog.list);
  const schedule = useQuery(api.schedule.get);
  return (
    <>
      <Hero href="/agendar" items={items} />
      <section id="servicos" className="wrap" style={{ paddingBottom: 48, scrollMarginTop: 90 }}>
        {items === undefined && <p className="muted" role="status">Carregando os serviços…</p>}
        {items?.length === 0 && <p className="muted">Nenhum serviço ainda. Adicione em Painel, na aba Serviços.</p>}
        {byCategory(items ?? []).map(([category, list]) => (
          <div key={category} style={{ paddingBottom: 36 }}>
            <h2 style={{ marginBottom: 18 }}>{category}</h2>
            <div className="grid">{list.map((item) => <ItemCard key={item._id} item={item} />)}</div>
          </div>
        ))}
      </section>
      <About />
      {schedule && (
        <section className="section wrap">
          <h2 style={{ marginBottom: 20 }}>Quando atendemos</h2>
          <ul className="list narrow">
            {schedule.week.map((d, i) => (
              <li key={DAYS[i]} className="row between" style={{ borderBottom: "1px solid var(--border-light)", paddingBottom: 10 }}>
                <span>{DAYS[i]}</span>
                <span className={d.open ? "price" : "muted"}>{d.open ? `${clock(d.start)} às ${clock(d.end)}` : "Fechado"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
