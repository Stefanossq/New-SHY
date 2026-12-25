"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useAction } from "convex/react";
import { MessageCircle, Send, Volume2, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import Sheet from "@/components/Sheet";
import { Cat } from "@/components/Traco";
import { errorText } from "@/lib/errors";
import { SITE } from "@/lib/site";

type Message = { sender: "user" | "bot"; text: string };

export default function WelcomeChatBot() {
  const sendMessage = useAction(api.gemini.chat);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{ sender: "bot", text: `Oi! Sou o atendente virtual do ${SITE.name}. O que você procura?` }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages, loading]);

  const add = (message: Message) => setMessages((list) => [...list, message]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    add({ sender: "user", text });
    setInput("");
    setLoading(true);
    try {
      add({ sender: "bot", text: (await sendMessage({ message: text })) || "Não encontrei uma resposta." });
    } catch (err) {
      add({ sender: "bot", text: errorText(err) });
    } finally {
      setLoading(false);
    }
  };

  const speak = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "pt-BR";
    window.speechSynthesis.speak(utterance);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn lav fab"><MessageCircle size={20} /> Conversar</button>
      {open && <Sheet label="Conversa" onClose={() => setOpen(false)}>
        <header><h2>Conversar</h2><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Fechar"><X size={22} /></button></header>
        <div ref={log} className="scroll stack" aria-live="polite" style={{ alignContent: "start" }}>
          <Cat pose="espia" />
          {messages.map((m, i) => (
            <div key={i} className="row" style={{ flexWrap: "nowrap", gap: 6, justifySelf: m.sender === "user" ? "end" : "start" }}>
              <p className={m.sender === "user" ? "bubble mine" : "bubble"}>{m.text}</p>
              {m.sender === "bot" && <button className="icon-btn" onClick={() => speak(m.text)} aria-label="Ouvir a mensagem"><Volume2 size={18} /></button>}
            </div>
          ))}
          {loading && <p className="muted">Escrevendo…</p>}
        </div>
        <footer>
          <form onSubmit={submit} className="row field" style={{ flex: 1, display: "flex", flexWrap: "nowrap" }}>
            <input autoFocus value={input} onChange={(e) => setInput(e.target.value)} aria-label="Mensagem" placeholder="Escreva sua mensagem" />
            <button className="btn small" disabled={loading} aria-label="Enviar"><Send size={18} /></button>
          </form>
        </footer>
      </Sheet>}
    </>
  );
}
