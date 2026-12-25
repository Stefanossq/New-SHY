"use client";
import { KeyboardEvent, ReactNode, useLayoutEffect, useRef } from "react";

/**
 * Gaveta lateral. Monte para abrir e desmonte para fechar: o foco entra nela e volta para quem abriu.
 * `modal={false}` deixa a página atrás utilizável (e o login do Clerk aparecer por cima).
 */
export default function Sheet({ label, onClose, modal = true, children }: { label: string; onClose: () => void; modal?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (modal) dialog?.showModal();
    else dialog?.show();
    return () => dialog?.close();
  }, [modal]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e: KeyboardEvent) => { if (!modal && e.key === "Escape") onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {children}
    </dialog>
  );
}
