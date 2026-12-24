"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, Heart } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Empty } from "@/components/Traco";

export default function PostView() {
  const { slug } = useParams<{ slug: string }>();
  const post = useQuery(api.jikan.getPostBySlug, { slug });
  const likePost = useMutation(api.mutations.likePost);

  if (post === undefined) return <p className="wrap page muted" role="status">Carregando…</p>;
  if (post === null) return <div className="wrap page"><Empty action={<Link href="/posts" className="btn">Ver todos os posts</Link>}>Este post não existe mais.</Empty></div>;

  return (
    <article className="wrap page narrow stack" style={{ gap: 26 }}>
      <Link href="/posts" className="btn-back"><ArrowLeft size={20} strokeWidth={2.8} /> Posts</Link>
      <h1>{post.title}</h1>
      <div className="row between">
        <span className="muted">Escrito com IA em {new Date(post.published_date).toLocaleDateString("pt-BR")}</span>
        <SignedIn><button onClick={() => likePost({ id: post._id })} className="btn small" aria-label={`Curtir, ${post.likes ?? 0} curtidas`}><Heart size={18} fill="currentColor" /> {post.likes ?? 0}</button></SignedIn>
        <SignedOut><SignInButton mode="modal"><button className="btn small" aria-label={`Curtir, ${post.likes ?? 0} curtidas`}><Heart size={18} fill="currentColor" /> {post.likes ?? 0}</button></SignInButton></SignedOut>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="shot" style={{ margin: 0, boxShadow: "0 0 0 8px var(--frame)" }}><img src={post.image_url} alt="" /></span>
      <div className="prose"><ReactMarkdown>{post.content_markdown}</ReactMarkdown></div>
      {post.comments && post.comments.length > 0 && (
        <section className="stack">
          <h2>Conversa inventada</h2>
          <p className="muted">Estes comentários foram escritos por IA. Não são de leitores reais.</p>
          {post.comments.map((c, i) => (
            <div key={i} className="stack" style={{ gap: 8, justifyItems: "start" }}>
              <strong>{c.user}</strong>
              <p className="bubble">{c.content}</p>
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
