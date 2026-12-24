"use client";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import SiteHeader from "@/components/SiteHeader";
import { SITE } from "@/lib/site";

const NAV = [
  { href: "/", label: "Início" },
  { href: "/posts", label: "Posts" },
  ...(SITE.features.payments ? [{ href: "/premium", label: "Seja apoiador" }] : []),
];

export default function Header() {
  const isAdmin = useQuery(api.authz.amIAdmin);
  return <SiteHeader nav={isAdmin ? [...NAV, { href: "/admin/dashboard", label: "Painel" }] : NAV} />;
}
