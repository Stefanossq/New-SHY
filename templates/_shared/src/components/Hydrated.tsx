"use client";
import { ReactNode, Suspense, useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Para telas que leem a URL e dados ao vivo: só monta o conteúdo no navegador.
 * Sem isso os dados podem chegar antes da hidratação, e o HTML deixa de bater com o do servidor.
 */
export default function Hydrated({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return <Suspense fallback={fallback}>{ready ? children : fallback}</Suspense>;
}
