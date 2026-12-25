"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { Paw } from "@/components/Traco";
import { SITE } from "@/lib/site";

export interface NavItem {
  href: string;
  label: string;
  /** Só aparece para quem entrou na conta. */
  signedIn?: boolean;
}

/** Cabeçalho do traço: marca com a pata, navegação e conta. `children` fica ao lado da conta. */
export default function SiteHeader({ nav, children }: { nav: NavItem[]; children?: ReactNode }) {
  const path = usePathname();
  const link = ({ href, label }: NavItem) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
  );
  return (
    <header className="header">
      <div className="wrap">
        <Link href="/" className="brand"><Paw /> <span>{SITE.name}</span></Link>
        <nav className="nav" aria-label="Principal">
          {nav.filter((n) => !n.signedIn).map(link)}
          <SignedIn>{nav.filter((n) => n.signedIn).map(link)}</SignedIn>
        </nav>
        {children}
        <SignedOut>
          <SignInButton mode="modal"><button className="btn ghost small">Entrar</button></SignInButton>
        </SignedOut>
        <SignedIn><UserButton /></SignedIn>
      </div>
    </header>
  );
}
