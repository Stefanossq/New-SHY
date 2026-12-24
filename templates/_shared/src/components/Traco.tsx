/* Peças do traço Gato Pingado que não dependem do app: gato, pata, cena de abertura, título e tela vazia. */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { SITE } from "@/lib/site";

const POSES = {
  espreita: [720, 718],
  espia: [900, 318],
  dorme: [700, 275],
  alerta: [553, 900],
} as const;
export type Pose = keyof typeof POSES;

/** O gato conta o estado da tela: dorme quando não há nada, se assusta quando algo chega. */
export function Cat({ pose, className = "" }: { pose: Pose; className?: string }) {
  const [width, height] = POSES[pose];
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/gato/${pose}.webp`} width={width} height={height} alt="" className={`cat ${className}`} />;
}

export function Paw({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 64 64" className={`paw ${className}`} style={style} fill="currentColor" aria-hidden="true">
      <path d="M32 33c8 0 15 7 15 14 0 5-4 8-8 7-3-.6-4.5-1.6-7-1.6S28 53.4 25 54c-4 1-8-2-8-7 0-7 7-14 15-14z" />
      <ellipse cx="13" cy="29" rx="5.6" ry="7.4" transform="rotate(-24 13 29)" />
      <ellipse cx="24" cy="15" rx="6" ry="8.2" transform="rotate(-8 24 15)" />
      <ellipse cx="40" cy="15" rx="6" ry="8.2" transform="rotate(8 40 15)" />
      <ellipse cx="51" cy="29" rx="5.6" ry="7.4" transform="rotate(24 51 29)" />
    </svg>
  );
}

export function Hill({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path fill="currentColor" d="M0 62C60 34 122 30 180 50 236 22 330 20 398 54 470 40 520 46 566 66 690 40 830 34 960 44 1130 20 1300 14 1440 8V120H0Z" />
    </svg>
  );
}

const PAWS = [[4, 72, 60, -18], [44, 12, 74, 14], [57, 60, 46, -8], [88, 8, 64, 20], [30, 84, 42, 10]];

/** Abertura do site: título à mão, chamada e o gato à espreita no morro. */
export function Scene({ href, children }: { href: string; children?: ReactNode }) {
  return (
    <section className="scene">
      <div className="scene-paws" aria-hidden="true">
        {PAWS.map(([x, y, size, rot]) => <Paw key={x} style={{ left: `${x}%`, top: `${y}%`, width: size, rotate: `${rot}deg` }} />)}
      </div>
      <div className="wrap">
        <div className="scene-copy">
          <svg viewBox="0 0 74 40" className="bursts" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden="true"><path d="M8 34 4 20M30 26 26 6M52 28l8-18" /></svg>
          <h1>{SITE.copy.heroTitle}</h1>
          <p>{SITE.copy.heroSubtitle}</p>
          <div className="row">
            <Link href={href} className="btn">{SITE.copy.ctaLabel} <ArrowRight className="go" size={24} strokeWidth={2.8} /></Link>
            {children}
          </div>
        </div>
      </div>
      <Hill className="scene-hill" />
      <Cat pose="espreita" className="scene-cat" />
    </section>
  );
}

/** Título de tela com a pata. */
export function ScreenHead({ children, sub, as: Tag = "h1" }: { children: ReactNode; sub?: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div className="screen-head">
      <Paw />
      <div>
        <Tag>{children}</Tag>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

/** Título de uma vitrine de cartões; com `peek`, o gato espia por cima deles. */
export function CardsHead({ children, sub, peek = false }: { children: ReactNode; sub?: ReactNode; peek?: boolean }) {
  return (
    <div className="cards-head">
      <ScreenHead as="h2" sub={sub}>{children}</ScreenHead>
      {peek && <Cat pose="espia" />}
    </div>
  );
}

/** Lista vazia: o gato dorme até ter o que fazer. */
export function Empty({ children, action, tight = false }: { children: ReactNode; action?: ReactNode; tight?: boolean }) {
  return (
    <div className={`empty${tight ? " tight" : ""}`}>
      <Cat pose="dorme" />
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Sobre o negócio. */
export function AboutSection() {
  if (!SITE.copy.aboutText) return null;
  return (
    <section className="section about">
      <div className="wrap">
        <Cat pose="alerta" />
        <div>
          <h2>{SITE.copy.aboutTitle}</h2>
          <p>{SITE.copy.aboutText}</p>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <>
      <Hill className="foot-hill" />
      <footer className="footer">
        <div className="wrap row between">
          <span className="brand"><Paw /> {SITE.name}</span>
          <span>{SITE.tagline}</span>
        </div>
      </footer>
    </>
  );
}
