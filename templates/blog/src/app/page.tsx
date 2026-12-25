"use client";
import { useState } from "react";
import Link from "next/link";
import { useAction, useQuery } from "convex/react";
import { SignedOut } from "@clerk/nextjs";
import { api } from "@/convex/_generated/api";
import PostCard from "@/components/PostCard";
import TeamCards from "@/components/TeamCards";
import { AboutSection, CardsHead, Empty, Scene } from "@/components/Traco";

export default function HomePage() {
  const posts = useQuery(api.jikan.getPosts);
  const generateTeam = useAction(api.jikan.generateTeam);
  const saved = useQuery(api.jikan.getTeams);
  const [fresh, setFresh] = useState<Awaited<ReturnType<typeof generateTeam>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const team = fresh ?? saved?.[0]?.characters;

  const recruit = async () => {
    setLoading(true);
    setError("");
    try {
      setFresh(await generateTeam());
    } catch {
      setError("Não consegui montar o time agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Scene href="/posts" />
      <section className="wrap" style={{ paddingTop: 40 }}>
        <CardsHead peek={!!posts && posts.length > 2}>Últimos posts</CardsHead>
        {posts === undefined && <p className="muted" role="status">Carregando…</p>}
        {posts?.length === 0 && <Empty>Ainda não há posts. Volte logo.</Empty>}
        <div className="grid">{posts?.slice(0, 3).map((p) => <PostCard key={p._id} post={p} />)}</div>
        {posts && posts.length > 3 && <p style={{ marginTop: 26 }}><Link href="/posts" className="btn">Ver todos os posts</Link></p>}
      </section>
      <section className="wrap stack" style={{ paddingTop: 80 }}>
        <CardsHead sub="Três personagens sorteados do mundo dos animes.">Monte seu time</CardsHead>
        {team ? <TeamCards characters={team} /> : <p className="muted">Você ainda não sorteou um time.</p>}
        <SignedOut><p className="muted">Entre na sua conta para guardar o time.</p></SignedOut>
        {error && <p className="error" role="alert">{error}</p>}
        <button onClick={recruit} disabled={loading} className="btn" style={{ justifySelf: "start" }}>{loading ? "Sorteando…" : "Sortear time"}</button>
      </section>
      <AboutSection />
    </>
  );
}
