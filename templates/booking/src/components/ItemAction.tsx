import Link from "next/link";
import { Item } from "@/lib/format";

export default function ItemAction({ item }: { item: Item }) {
  return <Link href={`/agendar?servico=${item._id}`} className="btn small" aria-label={`Agendar ${item.name}`}>Agendar</Link>;
}
