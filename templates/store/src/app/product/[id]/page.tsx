'use client';
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useCart } from "@/context/CartContext";
import { useState } from "react";
import { Star, ShoppingBag, ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { Cat, Empty } from '@/components/Traco';
import { useUser, SignInButton } from "@clerk/nextjs";
import { useParams } from "next/navigation";
import { SITE } from "@/lib/site";
import { formatAttribute } from "@/lib/theme";
import { formatBRL } from "@/types";

export default function ProductDetailsPage() {
    // No Next.js 15+, usar params como prop pode causar problemas de tipagem com Promises em Client Components.
    // Usar o hook useParams() é a forma recomendada e type-safe.
    const params = useParams();
    const productId = params?.id as Id<"products">;

    const product = useQuery(api.products.getById, productId ? { id: productId } : "skip");
    const reviews = useQuery(api.reviews.getByProduct, productId ? { productId } : "skip");
    const addReview = useMutation(api.reviews.add);
    const { addToCart } = useCart();
    const { isSignedIn } = useUser();

    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const isAdmin = useQuery(api.authz.amIAdmin);
    const removeReview = useMutation(api.reviews.remove);
    const [reviewMessage, setReviewMessage] = useState<string | null>(null);
    const [submittingReview, setSubmittingReview] = useState(false);

    if (product === undefined) return <p className="wrap page muted" role="status">Carregando…</p>;
    if (product === null) return <div className="wrap page"><Empty action={<Link href="/" className="btn">Ver produtos</Link>}>Este produto não existe mais.</Empty></div>;

    const handleAddReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!productId) return;
        setSubmittingReview(true);
        try {
            await addReview({ productId, rating, comment });
            setComment("");
            setReviewMessage("Avaliação publicada. Obrigado!");
        } catch {
            setReviewMessage("Não consegui publicar. Tente de novo.");
        } finally {
            setSubmittingReview(false);
        }
    };

    const avgRating = reviews && reviews.length > 0 
        ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1) 
        : null;

    return (
        <>
        <div className="wrap page stack" style={{ gap: 28 }}>
            <Link href="/" className="btn-back"><ArrowLeft size={20} strokeWidth={2.8} /> Voltar</Link>

            <div className="detail">
                <div className="framed">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <span className="shot"><img src={product.imageUrl || "/images/placeholder.svg"} alt={product.name} /></span>
                </div>
                <div className="stack">
                    <span className="badge" style={{ justifySelf: "start" }}>{product.category}</span>
                    <h1>{product.name}</h1>
                    <p style={{ fontSize: "1.25rem", color: "var(--cream-2)" }}>{product.description}</p>
                    <ul className="checks">
                        {SITE.productFields.map((field) => (
                            <li key={field.key}><span className="ck"><Check size={18} strokeWidth={3.2} /></span>{field.label}: {formatAttribute(field, product.attributes?.[field.key])}</li>
                        ))}
                        <li><span className={product.stock > 0 ? "ck" : "ck todo"}><Check size={18} strokeWidth={3.2} /></span>{product.stock > 0 ? `${product.stock} em estoque` : "Esgotado"}</li>
                        {avgRating && <li><span className="ck"><Star size={16} fill="currentColor" /></span>{avgRating.replace(".", ",")} de 5, em {reviews!.length} {reviews!.length === 1 ? "avaliação" : "avaliações"}</li>}
                    </ul>
                    <span className="price" style={{ fontSize: "2.4rem" }}>{formatBRL(product.price)}</span>
                    <button onClick={() => addToCart(productId)} disabled={product.stock < 1} className="btn" style={{ justifySelf: "start" }}>
                        <ShoppingBag size={22} /> Pôr no carrinho
                    </button>
                </div>
            </div>
        </div>
            <section className="about">
                <div className="wrap">
                    <Cat pose="alerta" />
                    <div className="stack">
                        <h2>O que acharam</h2>
                        {reviews?.length === 0 && <p>Ninguém avaliou ainda. Conte como foi.</p>}
                        {reviews?.map(r => (
                            <div key={r._id} className="panel stack" style={{ gap: 6 }}>
                                <div className="row between">
                                    <strong>{r.userName}</strong>
                                    <span className="row" style={{ gap: 2, color: "var(--accent)" }} role="img" aria-label={`${r.rating} de 5`}>{[...Array(5)].map((_, i) => <Star key={i} size={17} fill={i < r.rating ? "currentColor" : "none"} />)}</span>
                                </div>
                                <span>{r.comment}</span>
                                <span className="small muted">{new Date(r.createdAt).toLocaleDateString("pt-BR")}{isAdmin && <> · <button onClick={() => confirm("Excluir esta avaliação?") && removeReview({ id: r._id })}><u>Excluir</u></button></>}</span>
                            </div>
                        ))}
                        {isSignedIn ? (
                            <form onSubmit={handleAddReview} className="stack">
                                <div className="row" style={{ gap: 4 }} role="group" aria-label="Sua nota">
                                    {[1,2,3,4,5].map(star => (
                                        <button type="button" key={star} onClick={() => setRating(star)} aria-label={`${star} de 5`} aria-pressed={star === rating} style={{ color: "var(--accent)" }}>
                                            <Star fill={star <= rating ? "currentColor" : "none"} size={30} />
                                        </button>
                                    ))}
                                </div>
                                <label className="field">Sua opinião<textarea value={comment} onChange={e => setComment(e.target.value)} required /></label>
                                {reviewMessage && <p role="status">{reviewMessage}</p>}
                                <button type="submit" className="btn small" style={{ justifySelf: "start" }} disabled={submittingReview}>{submittingReview ? "Enviando…" : "Publicar avaliação"}</button>
                            </form>
                        ) : (
                            <SignInButton mode="modal"><button className="btn ghost small" style={{ justifySelf: "start" }}>Entrar para avaliar</button></SignInButton>
                        )}
                    </div>
                </div>
            </section>
        </>
    );
}
