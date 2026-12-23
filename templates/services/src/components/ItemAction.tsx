import Link from "next/link";
import { Item } from "@/lib/format";

export default function ItemAction({ item }: { item: Item }) {
  return <Link href={`/orcamento?servico=${item._id}`} className="btn small" aria-label={`Pedir orçamento de ${item.name}`}>Orçamento</Link>;
}
