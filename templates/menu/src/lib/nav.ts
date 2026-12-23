export const NAV: { href: string; label: string; signedIn?: boolean }[] = [
  { href: "/", label: "Cardápio" },
  { href: "/pedidos", label: "Meus pedidos", signedIn: true },
];

/** Texto antes do preço nos cartões. */
export const PRICE_PREFIX = "";
