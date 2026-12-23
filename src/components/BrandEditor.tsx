import { TriangleAlert } from 'lucide-react';
import { APPS } from '../../shared/catalog';
import { FONT_STYLES, paletteSchemaFor, type Brand, type CornerStyle, type FontStyle, type Palette, type SiteCopy } from '../../shared/content';
import type { Project } from '../lib/generate';

const COLORS: { key: keyof Palette; label: string }[] = [
  { key: 'background', label: 'Fundo' },
  { key: 'surface', label: 'Cartões' },
  { key: 'text', label: 'Texto' },
  { key: 'muted', label: 'Texto secundário' },
  { key: 'accent', label: 'Destaque' },
  { key: 'accentText', label: 'Texto do botão' },
];
const COPY: { key: keyof SiteCopy; label: string; max: number; long?: boolean }[] = [
  { key: 'heroTitle', label: 'Título', max: 60 },
  { key: 'heroSubtitle', label: 'Subtítulo', max: 160, long: true },
  { key: 'ctaLabel', label: 'Botão', max: 24 },
  { key: 'aboutTitle', label: 'Título da seção sobre', max: 50 },
  { key: 'aboutText', label: 'Texto da seção sobre', max: 360, long: true },
];

/** Ajuste fino à mão: a prévia acompanha cada mudança. */
export default function BrandEditor({ project, onChange }: { project: Project; onChange: (patch: Partial<Brand>) => void }) {
  const { brand } = project.studio;
  const check = paletteSchemaFor(APPS[project.input.app].themes).safeParse(brand.palette);
  return (
    <div className="space-y-7">
      <label className="block">Nome<input className="gp-input mt-1" value={brand.name} maxLength={40} onChange={(e) => onChange({ name: e.target.value })} /></label>

      <fieldset>
        <legend className="gp-title text-2xl">Cores</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {COLORS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 leading-tight">
              <input type="color" value={brand.palette[key]} onChange={(e) => onChange({ palette: { ...brand.palette, [key]: e.target.value } })} className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border-[3px] border-ink bg-transparent" />
              {label}
            </label>
          ))}
        </div>
        {!check.success && (
          <p className="mt-3 flex gap-2 text-warn" role="status">
            <TriangleAlert className="mt-1 h-4 w-4 shrink-0" />
            <span>Vai ficar difícil de ler: {check.error.issues.map((i) => i.message).join('; ')}.</span>
          </p>
        )}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="gp-title text-2xl">Personalidade</legend>
        <label className="block">Fonte
          <select className="gp-input mt-1" value={brand.style.font} onChange={(e) => onChange({ style: { ...brand.style, font: e.target.value as FontStyle } })}>
            {Object.entries(FONT_STYLES).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
          </select>
        </label>
        <label className="block">Cantos
          <select className="gp-input mt-1" value={brand.style.corners} onChange={(e) => onChange({ style: { ...brand.style, corners: e.target.value as CornerStyle } })}>
            <option value="reto">Retos</option>
            <option value="suave">Suaves</option>
            <option value="redondo">Redondos</option>
          </select>
        </label>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="gp-title text-2xl">Textos</legend>
        {COPY.map(({ key, label, max, long }) => {
          const props = { className: 'gp-input mt-1', value: brand.copy[key], maxLength: max, onChange: (e: { target: { value: string } }) => onChange({ copy: { ...brand.copy, [key]: e.target.value } }) };
          return <label key={key} className="block">{label}{long ? <textarea rows={3} {...props} /> : <input {...props} />}</label>;
        })}
      </fieldset>
    </div>
  );
}
