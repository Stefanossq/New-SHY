// Substituído pelo Gato Pingado ao gerar o projeto (catálogo inicial).
export const SEED_PRODUCTS: SeedItem[] = [];

export interface SeedItem {
  name: string;
  price: number;
  description: string;
  category: string;
  imageUrl: string;
  durationMinutes?: number;
  attributes: Record<string, string | number>;
}
