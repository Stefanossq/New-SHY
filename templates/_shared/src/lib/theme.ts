import type { CSSProperties } from "react";
import type { SiteConfig, SiteProductField } from "./siteTypes";

/** Variáveis CSS do clima, aplicadas no <body>: trocar a paleta em src/lib/site.ts muda o site inteiro. */
export const themeVars = ({ palette: p }: Pick<SiteConfig, "palette">): CSSProperties => {
  const vars: Record<string, string> = {
    "--ink": "#0c0b0e",
    "--cream": p.text,
    "--cream-2": `color-mix(in srgb, ${p.text} 88%, ${p.background})`,
    // Mesma cor do morro desenhado nas imagens do gato.
    "--hill": "#faf0e8",
    "--frame": `color-mix(in srgb, ${p.text} 14%, ${p.background})`,
    "--line": `color-mix(in srgb, ${p.text} 24%, ${p.background})`,
    "--line-strong": `color-mix(in srgb, ${p.text} 48%, ${p.background})`,
    "--bg-main": p.background,
    "--bg-card": p.surface,
    "--text-main": p.text,
    "--text-muted": p.muted,
    "--accent": p.accent,
    "--accent-text": p.accentText,
    "--error": "#ff9b8a",
  };
  return { ...vars, color: p.text, colorScheme: "dark" } as CSSProperties;
};

/** Valor de um campo extra formatado para exibição ("250 g", "Média"). */
export const formatAttribute = (field: SiteProductField, value: string | number | undefined): string => {
  if (value === undefined || value === "") return "—";
  // Sem separador de milhar: anos e códigos ("2017") não podem virar "2.017".
  const text = typeof value === "number" ? value.toLocaleString("pt-BR", { useGrouping: false, maximumFractionDigits: 2 }) : value;
  return field.unit ? `${text} ${field.unit}` : text;
};
