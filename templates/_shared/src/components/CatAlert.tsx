"use client";
import { useEffect, useRef, useState } from "react";
import { Cat } from "@/components/Traco";

/** O gato espia da borda da tela quando aparece um id novo em `ids`. Não avisa do que já estava lá. */
export default function CatAlert({ ids, message }: { ids: string[]; message: string }) {
  const seen = useRef(new Set(ids));
  const [alertId, setAlertId] = useState(0);
  const visible = alertId > 0;
  const key = ids.join();
  useEffect(() => {
    const fresh = key.split(",").filter((id) => id && !seen.current.has(id));
    for (const id of fresh) seen.current.add(id);
    if (fresh.length) setAlertId((n) => n + 1);
  }, [key]);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setAlertId(0), 7000);
    return () => clearTimeout(timer);
  }, [visible, alertId]);
  return (
    <div role="status">
      {visible && <div className="pop"><p>{message}</p><Cat pose="espia" /></div>}
    </div>
  );
}
