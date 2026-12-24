import ItemAction from "@/components/ItemAction";
import { brl, duration, Item } from "@/lib/format";
import { SITE } from "@/lib/site";
import { formatAttribute } from "@/lib/theme";
import { PRICE_PREFIX } from "@/lib/nav";

export default function ItemCard({ item }: { item: Item }) {
  const facts = SITE.productFields.filter((f) => item.attributes[f.key] !== undefined && item.attributes[f.key] !== "");
  return (
    <article className="card"><div className="card-in">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {item.imageUrl && <span className="shot"><img src={item.imageUrl} alt="" loading="lazy" /></span>}
      <div className="body">
        <h3>{item.name}</h3>
        <p className="muted">{item.description}</p>
        {facts.length > 0 && (
          <ul className="facts">
            {facts.map((f) => <li key={f.key}>{f.label}: {formatAttribute(f, item.attributes[f.key])}</li>)}
          </ul>
        )}
        <div className="row between">
          <span>
            {PRICE_PREFIX && <span className="small muted">{PRICE_PREFIX} </span>}
            <span className="price">{brl(item.price)}</span>
            {item.durationMinutes && <span className="small muted"> · {duration(item.durationMinutes)}</span>}
          </span>
          <ItemAction item={item} />
        </div>
      </div>
    </div></article>
  );
}
