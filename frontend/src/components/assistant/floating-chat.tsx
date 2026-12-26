"use client";

import { AssistantModalPrimitive } from "@assistant-ui/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAssistant } from "./assistant-provider";
import styles from "./floating-chat.module.css";

export function FloatingChat() {
  const { messages, sendMessage, open, setOpen } = useAssistant();
  const [draft, setDraft] = useState("");
  const pathname = usePathname();

  const messagesEnd = useRef<HTMLDivElement>(null);
  // The conversation change triggers scrolling to the latest message.
  // biome-ignore lint/correctness/useExhaustiveDependencies: Scroll when messages change.
  useEffect(() => { messagesEnd.current?.scrollIntoView({ block: "nearest" }); }, [messages]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    sendMessage(text);
    setDraft("");
  }

  if (pathname === "/assistente" || pathname === "/acesso") return null;
  return (
    <AssistantModalPrimitive.Root open={open} onOpenChange={setOpen} unstable_openOnRunStart={false}>
    <div className={styles.root}>
      <AssistantModalPrimitive.Content asChild side="top" align="end" sideOffset={12}>
        <section className={styles.panel} aria-label="Assistente SalValor">
          <header className={styles.header}>
            <span className={styles.avatar} aria-hidden="true">✦</span>
            <div className={styles.heading}><strong>Assistente SalValor</strong><span>Conversas simuladas</span></div>
            <Link className={styles.iconButton} href="/assistente" onClick={() => setOpen(false)} aria-label="Abrir conversa completa">↗</Link>
            <button className={styles.iconButton} type="button" onClick={() => setOpen(false)} aria-label="Fechar assistente">×</button>
          </header>
          <div className={styles.messages} aria-live="polite">
            {messages.length === 0 && <p className={styles.empty}>Olá! Como posso ajudar você hoje?</p>}
            {messages.map((message) => <div key={message.id} className={message.role === "user" ? styles.userMessage : styles.assistantMessage}>{message.content}</div>)}
            <div ref={messagesEnd} />
          </div>
          <form className={styles.form} onSubmit={submit}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Escreva sua mensagem..." aria-label="Mensagem para o assistente" />
            <button type="submit" disabled={!draft.trim()} aria-label="Enviar mensagem">↑</button>
          </form>
        </section>
      </AssistantModalPrimitive.Content>
      <AssistantModalPrimitive.Trigger asChild><button type="button" className={styles.launcher} aria-label={open ? "Fechar assistente" : "Abrir assistente"} aria-expanded={open}>
        <span aria-hidden="true">{open ? "×" : "✦"}</span><span>Assistente</span>
      </button></AssistantModalPrimitive.Trigger>
    </div>
    </AssistantModalPrimitive.Root>
  );
}
