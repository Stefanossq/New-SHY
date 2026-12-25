"use client";
import { useEffect, useState } from "react";
import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";

interface Anime {
  mal_id: number;
  url: string;
  title: string;
  score: number | null;
}

export default function AiringWidget() {
  const getSchedule = useAction(api.jikan.getAiringSchedule);
  const [animes, setAnimes] = useState<Anime[] | null>(null);

  useEffect(() => {
    let active = true;
    getSchedule()
      .catch(() => [])
      .then((list) => { if (active) setAnimes(list); });
    return () => { active = false; };
  }, [getSchedule]);

  return (
    <section className="panel stack">
      <h2>No ar hoje</h2>
      {animes === null && <p className="muted" role="status">Buscando a programação…</p>}
      {animes?.length === 0 && <p className="muted">Programação indisponível agora.</p>}
      <ul className="list">
        {animes?.slice(0, 5).map((a) => (
          <li key={a.mal_id}>
            <a href={a.url} target="_blank" rel="noopener noreferrer" className="row between" style={{ flexWrap: "nowrap" }}>
              <span>{a.title}</span>{a.score && <span className="badge">{a.score}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
