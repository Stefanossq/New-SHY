"use client";
import { useRef, useState } from "react";
import { useMutation } from "convex/react";
import { ImagePlus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

/** Envio de imagem para o armazenamento do Convex. `value` é a URL pública. */
export default function ImageField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const publishImage = useMutation(api.files.publishImage);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(await generateUploadUrl(), { method: "POST", headers: { "Content-Type": file.type }, body: file });
      if (!res.ok) throw new Error("O envio falhou. Tente de novo.");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      const result = await publishImage({ storageId });
      if (!result.url) throw new Error(result.error ?? "O envio falhou. Tente de novo.");
      onChange(result.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "O envio falhou. Tente de novo.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" width={72} height={72} style={{ objectFit: "cover", borderRadius: "var(--radius)", border: "1px solid var(--border-light)" }} />
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "0.7rem 1rem", border: "1px dashed var(--text-muted)", borderRadius: "var(--radius)", color: "var(--text-main)", background: "none", cursor: "pointer" }}
      >
        <ImagePlus size={18} /> {busy ? "Enviando…" : value ? "Trocar imagem" : "Enviar imagem"}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden onChange={(e) => upload(e.target.files?.[0])} />
      {error && <p role="alert" style={{ color: "var(--error, #dc2626)", flexBasis: "100%" }}>{error}</p>}
    </div>
  );
}
