'use client';

export interface ShippingAddress {
  fullName: string;
  address: string;
  city: string;
  postalCode: string;
}

export const emptyAddress = (fullName = ''): ShippingAddress => ({ fullName, address: '', city: '', postalCode: '' });

export default function ShippingForm({ value, onChange }: { value: ShippingAddress; onChange: (v: ShippingAddress) => void }) {
  const field = (key: keyof ShippingAddress, label: string, autoComplete: string) => (
    <label className="field">{label}<input value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value })} required autoComplete={autoComplete} /></label>
  );
  return (
    <>
      <h2>Entrega</h2>
      {field('fullName', 'Nome completo', 'name')}
      {field('address', 'Endereço', 'street-address')}
      <div className="two">
        {field('city', 'Cidade', 'address-level2')}
        {field('postalCode', 'CEP', 'postal-code')}
      </div>
    </>
  );
}
