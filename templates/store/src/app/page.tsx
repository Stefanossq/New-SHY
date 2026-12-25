'use client';
import { useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import ProductList from '@/components/ProductList';
import { AboutSection, Empty, Scene } from '@/components/Traco';

export default function HomePage() {
  const products = useQuery(api.products.get);
  return (
    <>
      <Scene href="#produtos" />
      <section id="produtos" className="wrap" style={{ paddingTop: 40, scrollMarginTop: 90 }}>
        {products === undefined && <p className="muted" role="status">Carregando os produtos…</p>}
        {products?.length === 0 && <Empty>A vitrine ainda está sendo montada. Volte logo.</Empty>}
        {products && products.length > 0 && <ProductList products={products} />}
      </section>
      <AboutSection />
    </>
  );
}
