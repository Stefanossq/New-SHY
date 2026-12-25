'use client';
import { useState } from 'react';
import { useQuery, useMutation } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { errorText } from '@/lib/errors';
import { Id } from '@/convex/_generated/dataModel';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Product, ORDER_STATUS_LABEL, formatBRL } from '@/types';
import { SITE } from '@/lib/site';
import { AdminGate, Tabs } from '@/components/AdminGate';
import CatAlert from '@/components/CatAlert';
import { Empty } from '@/components/Traco';
import ImageField from '@/components/ImageField';

const EMPTY = { name: '', price: 0, stock: 0, description: '', category: '', imageUrl: '', attributes: {} as Record<string, string | number> };

function Products() {
  const products = useQuery(api.products.get);
  const deleteProduct = useMutation(api.products.remove);
  const addProduct = useMutation(api.products.add);
  const updateProduct = useMutation(api.products.update);

  const [editing, setEditing] = useState<Id<'products'> | null>(null);
  const [previousStock, setPreviousStock] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const [formData, setFormData] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (isNew) await addProduct(formData);
      else if (editing) await updateProduct({ id: editing, previousStock, ...formData });
      setEditing(null);
      setIsNew(false);
      setFormData(EMPTY);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const handleEdit = (p: Product) => {
    setEditing(p._id);
    setPreviousStock(p.stock);
    setIsNew(false);
    setFormData({ name: p.name, price: p.price, stock: p.stock, description: p.description, category: p.category, imageUrl: p.imageUrl, attributes: p.attributes ?? {} });
  };

  const handleDelete = async (p: Product) => {
    if (confirm(`Excluir "${p.name}"?`)) await deleteProduct({ id: p._id });
  };

  const close = () => { setIsNew(false); setEditing(null); setError(null); };
  if (products === undefined) return <p className="muted" role="status">Carregando…</p>;

  if (isNew || editing) {
    return (
      <form onSubmit={handleSubmit} className="panel stack narrow">
        <h2>{isNew ? 'Novo produto' : 'Editar produto'}</h2>
        <ImageField value={formData.imageUrl} onChange={(imageUrl) => setFormData((prev) => ({ ...prev, imageUrl }))} />
        <label className="field">Nome<input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required /></label>
        <label className="field">Descrição<textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required /></label>
        <div className="two">
          <label className="field">Preço (R$)<input type="number" step="0.01" min="0.01" value={formData.price || ''} onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })} required /></label>
          <label className="field">Estoque<input type="number" min="0" step="1" value={formData.stock} onChange={(e) => setFormData({ ...formData, stock: Number(e.target.value) })} required /></label>
          <label className="field">Categoria<input value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} required /></label>
          {SITE.productFields.map((field) => (
            <label key={field.key} className="field">
              {field.unit ? `${field.label} (${field.unit})` : field.label}
              <input
                type={field.type === 'number' ? 'number' : 'text'}
                step="any"
                value={formData.attributes[field.key] ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  const value = field.type === 'number' && raw !== '' ? Number(raw) : raw;
                  setFormData({ ...formData, attributes: { ...formData.attributes, [field.key]: value } });
                }}
              />
            </label>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button type="submit" className="btn">Salvar produto</button>
          <button type="button" className="btn ghost" onClick={close}>Cancelar</button>
        </div>
      </form>
    );
  }

  return (
    <div className="stack">
      <div className="row between">
        <p className="muted">{products.length} produtos</p>
        <button className="btn lav small" onClick={() => { setIsNew(true); setFormData(EMPTY); }}><Plus size={18} /> Novo produto</button>
      </div>
      {products.length === 0 && <Empty>Nenhum produto ainda.</Empty>}
      <ul className="list">
        {products.map((p) => (
          <li key={p._id} className="panel row" style={{ padding: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.imageUrl && <img src={p.imageUrl} alt="" className="thumb" />}
            <div style={{ flex: 1, minWidth: 160 }}>
              <h3>{p.name}</h3>
              <p className="small muted">{p.category} · {formatBRL(p.price)} · {p.stock} em estoque</p>
            </div>
            <button className="icon-btn" onClick={() => handleEdit(p)} aria-label={`Editar ${p.name}`}><Pencil size={18} /></button>
            <button className="icon-btn" onClick={() => handleDelete(p)} aria-label={`Excluir ${p.name}`}><Trash2 size={18} /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Orders() {
  const orders = useQuery(api.orders.all);
  const setStatus = useMutation(api.orders.setStatus);
  const refunds = useQuery(api.orders.refunds);
  const markRefunded = useMutation(api.orders.markRefunded);
  const [error, setError] = useState<string | null>(null);
  const run = (task: Promise<unknown>) => task.then(() => setError(null), (err) => setError(errorText(err)));
  if (orders === undefined) return <p className="muted" role="status">Carregando…</p>;
  if (orders.length === 0) return <Empty>Nenhum pedido ainda. Quando chegar, aparece aqui na hora.</Empty>;
  return (
    <>
    {error && <p className="error" role="alert">{error}</p>}
    {refunds?.map((o) => (
      <div key={o._id} className="notice row between" style={{ marginBottom: 14 }}>
        <span>Devolva {formatBRL(o.total)} do pedido de {new Date(o._creationTime).toLocaleDateString('pt-BR')} ({o.shippingAddress.fullName}) no painel do Stripe.</span>
        <button className="btn ghost small" onClick={() => run(markRefunded({ id: o._id }))}>Já devolvi</button>
      </div>
    ))}
    <ul className="list">
      {orders.map((o) => (
        <li key={o._id} className="panel row between">
          <span>
            <strong>{o.shippingAddress.fullName}</strong>
            <span className="small muted" style={{ display: 'block' }}>#{o._id.substring(0, 8)} · {new Date(o._creationTime).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span>
          </span>
          <span className="row"><span className="badge">{ORDER_STATUS_LABEL[o.status]}</span><span className="price">{formatBRL(o.total)}</span></span>
          {(o.status === 'placed' || o.status === 'paid') && (
            <span className="row" style={{ flexBasis: '100%' }}>
              <button className="btn small" onClick={() => run(setStatus({ id: o._id, status: 'delivered' }))}>Marcar como entregue</button>
              <button className="btn ghost small" onClick={() => confirm(o.status === 'paid' ? 'Cancelar? Você precisará devolver o valor no painel do Stripe.' : 'Cancelar este pedido? Os itens voltam ao estoque.') && run(setStatus({ id: o._id, status: 'cancelled' }))}>Cancelar pedido</button>
            </span>
          )}
        </li>
      ))}
    </ul>
    </>
  );
}

/** Fica montado em qualquer aba, para o aviso não depender de estar em Pedidos. */
function NewOrderAlert() {
  const orders = useQuery(api.orders.all);
  return orders ? <CatAlert ids={orders.filter((o) => o.status === 'placed' || o.status === 'paid').map((o) => o._id)} message="Chegou pedido novo!" /> : null;
}

export default function AdminPage() {
  return (
    <AdminGate>
      <div className="wrap page" style={{ maxWidth: 1600 }}>
        <NewOrderAlert />
        <Tabs tabs={[{ label: 'Pedidos', content: <Orders /> }, { label: 'Produtos', content: <Products /> }]} />
      </div>
    </AdminGate>
  );
}
