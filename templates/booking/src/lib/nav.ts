export const NAV: { href: string; label: string; signedIn?: boolean }[] = [
  { href: "/#servicos", label: "Serviços" },
  { href: "/agendar", label: "Agendar" },
  { href: "/reservas", label: "Meus horários", signedIn: true },
];

/** Texto antes do preço nos cartões. */
export const PRICE_PREFIX = "";
