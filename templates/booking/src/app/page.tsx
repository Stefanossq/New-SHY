"use client";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import ItemCard from "@/components/ItemCard";
import { AboutSection, CardsHead, Empty, Scene } from "@/components/Traco";
import { byCategory } from "@/lib/format";
import { clock } from "@/lib/time";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default function HomePage() {
  const items = useQuery(api.catalog.list);
  const schedule = useQuery(api.schedule.get);
  return (
    <>
      <Scene href="/agendar" />
      <section id="servicos" className="wrap" style={{ paddingTop: 40, scrollMarginTop: 90 }}>
        {items === undefined && <p className="muted" role="status">Carregando os serviços…</p>}
        {items?.length === 0 && <Empty>A lista de serviços ainda está sendo montada. Volte logo.</Empty>}
        {byCategory(items ?? []).map(([category, list], i) => (
          <div key={category} style={{ paddingBottom: 36 }}>
            <CardsHead peek={i === 0 && list.length > 2}>{category}</CardsHead>
            <div className="grid">{list.map((item) => <ItemCard key={item._id} item={item} />)}</div>
          </div>
        ))}
      </section>
      {schedule && (
        <section className="section wrap">
          <h2 style={{ marginBottom: 20 }}>Quando atendemos</h2>
          <ul className="panel list narrow">
            {schedule.week.map((d, i) => (
              <li key={DAYS[i]} className="row between" style={{ borderBottom: "2px dashed var(--line)", paddingBottom: 10 }}>
                <span>{DAYS[i]}</span>
                <span className={d.open ? "price" : "muted"}>{d.open ? `${clock(d.start)} às ${clock(d.end)}` : "Fechado"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <AboutSection />
    </>
  );
}
