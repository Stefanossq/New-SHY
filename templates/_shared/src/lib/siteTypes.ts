// Formato da configuração do site (src/lib/site.ts). Gerado pelo Gato Pingado.

export interface SitePalette {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
}

export interface SiteCopy {
  heroTitle: string;
  heroSubtitle: string;
  ctaLabel: string;
  aboutTitle: string;
  aboutText: string;
}

export interface SiteStyle {
  font: string;
  /** Raio dos cantos de botões, cartões e campos. */
  radius: string;
  /** Paleta clara? Define o tema dos componentes do navegador e do login. */
  light: boolean;
}

/** Campo extra dos itens do catálogo (valores ficam em `product.attributes[key]`). */
export interface SiteProductField {
  key: string;
  label: string;
  type: "text" | "number";
  unit?: string;
}

export interface SiteConfig {
  name: string;
  tagline: string;
  description: string;
  /** Mesmo valor de palette.accent (mantido por compatibilidade). */
  accentColor: string;
  palette: SitePalette;
  copy: SiteCopy;
  style: SiteStyle;
  productFields: SiteProductField[];
  features: {
    payments: boolean;
    assistant: boolean;
  };
}
