import Link from "next/link";
import { Item } from "@/lib/format";
import { SITE } from "@/lib/site";

/** Abertura da página inicial, com um mosaico dos primeiros itens do catálogo. */
export default function Hero({ href, items }: { href: string; items: Item[] | undefined }) {
  const photos = (items ?? []).filter((i) => i.imageUrl).slice(0, 3);
  return (
    <section className="wrap hero">
      <div>
        <h1>{SITE.copy.heroTitle}</h1>
        <p>{SITE.copy.heroSubtitle}</p>
        <Link href={href} className="btn">{SITE.copy.ctaLabel}</Link>
      </div>
      {photos.length === 3 && (
        <div className="mosaic" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photos.map((p) => <img key={p._id} src={p.imageUrl} alt="" />)}
        </div>
      )}
    </section>
  );
}
