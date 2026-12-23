"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { api } from "@/convex/_generated/api";
import HeaderExtra from "@/components/HeaderExtra";
import { NAV } from "@/lib/nav";
import { SITE } from "@/lib/site";

export default function Header() {
  const isAdmin = useQuery(api.authz.amIAdmin);
  const path = usePathname();
  const link = (href: string, label: string) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
  );
  return (
    <header className="header">
      <div className="wrap">
        <Link href="/" className="brand">{SITE.name}</Link>
        <nav className="nav" aria-label="Principal">
          {NAV.filter((n) => !n.signedIn).map((n) => link(n.href, n.label))}
          <SignedIn>{NAV.filter((n) => n.signedIn).map((n) => link(n.href, n.label))}</SignedIn>
          {isAdmin && link("/admin", "Painel")}
        </nav>
        <HeaderExtra />
        <SignedOut>
          <SignInButton mode="modal"><button className="btn ghost small">Entrar</button></SignInButton>
        </SignedOut>
        <SignedIn><UserButton /></SignedIn>
      </div>
    </header>
  );
}
