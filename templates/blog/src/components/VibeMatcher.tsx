"use client";
import { FormEvent, useState } from "react";
import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { errorText } from "@/lib/errors";

interface Anime {
  mal_id: number;
  url: string;
  title: string;
  score: number | null;
  images: { jpg: { image_url: string } };
}

export default function VibeMatcher() {
  const matchVibe = useAction(api.jikan.matchVibe);
  const [vibe, setVibe] = useState("");
  const [result, setResult] = useState<{ keyword: string; animes: Anime[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!vibe.trim()) return;
    setLoading(true);
    setError("");
    try {
      setResult(await matchVibe({ vibe }));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel stack">
      <h2>O que ver hoje?</h2>
      <form onSubmit={submit} className="stack">
        <label className="field">Como você está se sentindo?<input value={vibe} maxLength={120} onChange={(e) => setVibe(e.target.value)} placeholder="Triste, mas com esperança" /></label>
        <button disabled={loading} className="btn small" style={{ justifySelf: "start" }}>{loading ? "Procurando…" : "Achar um anime"}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {result?.animes.length === 0 && <p className="muted">{result.keyword === "Error" ? "A busca falhou. Tente de novo." : result.keyword}</p>}
      {result && result.animes.length > 0 && (
        <ul className="list">
          {result.animes.map((a) => (
            <li key={a.mal_id}>
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="row" style={{ flexWrap: "nowrap" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.images.jpg.image_url} alt="" className="thumb" />
                <span><strong>{a.title}</strong><span className="small muted" style={{ display: "block" }}>Nota {a.score ?? "ainda não disponível"}</span></span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
