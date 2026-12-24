"use client";
import { useRef, useState } from "react";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { ImagePlus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { errorText } from "@/lib/errors";
import { ARTS } from "@/lib/arts";
import { Id } from "@/convex/_generated/dataModel";

/** Foto enviada (vai para o armazenamento do Convex) ou ilustração do traço, de public/arte. `value` é a URL pública. */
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
      if (!res.ok) throw new ConvexError("O envio falhou. Tente de novo.");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      const result = await publishImage({ storageId });
      if (!result.url) throw new ConvexError(result.error ?? "O envio falhou. Tente de novo.");
      onChange(result.url);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="thumb" />
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="btn ghost small"
      >
        <ImagePlus size={18} /> {busy ? "Enviando…" : value ? "Trocar por uma foto" : "Enviar foto"}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden onChange={(e) => upload(e.target.files?.[0])} />
      {error && <p role="alert" style={{ color: "var(--error)", flexBasis: "100%" }}>{error}</p>}
      <details style={{ flexBasis: "100%" }}>
        <summary style={{ cursor: "pointer" }}>Ou escolha uma ilustração</summary>
        <div className="arts" role="group" aria-label="Ilustrações">
          {ARTS.map((art) => (
            <button key={art.src} type="button" title={art.label} aria-label={art.label} aria-pressed={art.src === value} onClick={() => onChange(art.src)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={art.src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
