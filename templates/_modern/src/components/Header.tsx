"use client";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import HeaderExtra from "@/components/HeaderExtra";
import SiteHeader from "@/components/SiteHeader";
import { NAV } from "@/lib/nav";

export default function Header() {
  const isAdmin = useQuery(api.authz.amIAdmin);
  return <SiteHeader nav={isAdmin ? [...NAV, { href: "/admin", label: "Painel" }] : NAV}><HeaderExtra /></SiteHeader>;
}
