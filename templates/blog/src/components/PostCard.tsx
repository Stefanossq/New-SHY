import Link from "next/link";
import { Heart } from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";

export default function PostCard({ post }: { post: Doc<"posts"> }) {
  const href = `/posts/${post.slug}`;
  return (
    <article className="card">
      <div className="card-in">
        <Link href={href} className="shot" tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.image_url} alt="" loading="lazy" />
        </Link>
        <div className="body">
          <h3><Link href={href}>{post.title}</Link></h3>
          <p>{new Date(post.published_date).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</p>
          <div className="row between">
            <span className="row" style={{ gap: 6 }}><Heart size={18} fill="currentColor" /> {post.likes ?? 0}</span>
            <Link href={href} className="btn small" aria-label={`Ler ${post.title}`}>Ler</Link>
          </div>
        </div>
      </div>
    </article>
  );
}
