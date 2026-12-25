import type { Brand, SiteCopy } from '../../shared/content';
import { MOODS, MOOD_IDS, paletteOf } from '../../shared/moods';
import type { Project } from '../lib/generate';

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
  return (
    <div className="space-y-7">
      <label className="block">Nome<input className="gp-input mt-1" value={brand.name} maxLength={40} onChange={(e) => onChange({ name: e.target.value })} /></label>

      <fieldset>
        <legend className="gp-title text-2xl">Clima</legend>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {MOOD_IDS.map((id) => {
            const { palette, label } = MOODS[id];
            const active = id === brand.mood;
            return (
              <button key={id} type="button" aria-pressed={active} title={MOODS[id].hint} onClick={() => onChange({ mood: id, accent: undefined })}
                className={`overflow-hidden rounded-2xl border-[3px] text-left transition-transform hover:-translate-y-0.5 ${active ? 'border-cream' : 'border-ink'}`} style={{ background: palette.background, color: palette.text }}>
                <svg viewBox="0 0 90 44" className="block w-full" aria-hidden="true">
                  <circle cx="63" cy="19" r="11" fill={palette.accent} />
                  <path d="M0 44V33c14-9 26-9 38-2 16-7 34-7 52 1v12Z" fill={palette.text} />
                </svg>
                <span className="block px-3 py-1.5">{label}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-3">
            <input type="color" value={paletteOf(brand).accent} onChange={(e) => onChange({ accent: e.target.value })} className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border-[3px] border-ink bg-transparent" />
            Cor da sua marca
          </label>
          {brand.accent && <button type="button" className="underline underline-offset-4" onClick={() => onChange({ accent: undefined })}>Usar a do clima</button>}
        </div>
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
