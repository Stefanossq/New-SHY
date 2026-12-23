"use client";
import { ReactNode } from "react";
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react";
import { SignInButton } from "@clerk/nextjs";

/** Pede login antes de mostrar o conteúdo, sem perder a página atual. */
export default function SignInGate({ reason, children }: { reason: string; children: ReactNode }) {
  return (
    <>
      <AuthLoading><p className="muted" role="status">Carregando…</p></AuthLoading>
      <Unauthenticated>
        <div className="panel stack" style={{ justifyItems: "start" }}>
          <p>{reason}</p>
          <SignInButton mode="modal"><button className="btn">Entrar ou criar conta</button></SignInButton>
        </div>
      </Unauthenticated>
      <Authenticated>{children}</Authenticated>
    </>
  );
}
