"use client";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import AiringWidget from "@/components/AiringWidget";
import PostCard from "@/components/PostCard";
import VibeMatcher from "@/components/VibeMatcher";
import { Empty, ScreenHead } from "@/components/Traco";

export default function PostsPage() {
  const posts = useQuery(api.jikan.getPosts);
  const game = useQuery(api.jikan.getLatestGame);
  const promo = useQuery(api.jikan.getPromo);
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const visible = posts?.filter((p) => `${p.title} ${p.content_markdown}`.toLowerCase().includes(term));

  return (
    <div className="wrap page stack" style={{ gap: 30 }}>
      <div className="row between">
        <ScreenHead sub="Recomendações e jogos.">Posts</ScreenHead>
        <label className="field" style={{ flex: "0 1 340px" }}><input type="search" aria-label="Buscar posts" placeholder="Buscar nos posts" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      </div>
      <div className="with-aside">
        <div className="stack" style={{ gap: 40, minWidth: 0 }}>
          {visible === undefined && <p className="muted" role="status">Carregando…</p>}
          {visible?.length === 0 && <Empty>{term ? `Nada sobre “${search.trim()}” por aqui.` : "Ainda não há posts. Volte logo."}</Empty>}
          <div className="grid">{visible?.map((p) => <PostCard key={p._id} post={p} />)}</div>
          {promo && !term && (
            <section className="stack">
              <h2>{promo.title}</h2>
              <iframe className="video" src={`${promo.embed_url}?autoplay=0`} allowFullScreen title={promo.title} />
            </section>
          )}
          {game && !term && (
            <section className="stack">
              <h2>Jogo da semana</h2>
              <div className="panel row" style={{ alignItems: "start", gap: 22 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={game.thumbnail} alt="" className="thumb" style={{ width: 190, height: "auto" }} />
                <div className="stack" style={{ flex: 1, minWidth: 220, gap: 10, justifyItems: "start" }}>
                  <h3>{game.title}</h3>
                  <span className="badge">{game.platform}</span>
                  <p>{game.gemini_recommendation}</p>
                  <a href={game.game_url} target="_blank" rel="noopener noreferrer" className="btn small">Ver o jogo</a>
                </div>
              </div>
            </section>
          )}
        </div>
        <aside className="stack">
          <VibeMatcher />
          <AiringWidget />
        </aside>
      </div>
    </div>
  );
}
