"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAssistant } from "./assistant-provider";
import styles from "./full-page-chat.module.css";

const suggestions = [
  "Como estão meus gastos neste mês?",
  "Como posso organizar minhas finanças?",
  "Me ajude a planejar uma meta financeira",
];

export function FullPageChat() {
  const { conversations, activeId, setActiveId, messages, sendMessage, newConversation } = useAssistant();
  const [input, setInput] = useState("");

  const messagesEnd = useRef<HTMLDivElement>(null);
  // The conversation change triggers scrolling to the latest message.
  // biome-ignore lint/correctness/useExhaustiveDependencies: Scroll when messages change.
  useEffect(() => { messagesEnd.current?.scrollIntoView({ block: "nearest" }); }, [messages]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    sendMessage(text);
    setInput("");
  }

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar} aria-label="Histórico de conversas">
        <div className={styles.sidebarHeader}>
          <div><span className={styles.eyebrow}>SALVALOR</span><h2>Assistente</h2></div>
          <button className={styles.newButton} type="button" onClick={newConversation} aria-label="Nova conversa">+</button>
        </div>
        <p className={styles.historyLabel}>SUAS CONVERSAS</p>
        <div className={styles.history}>
          {conversations.map((conversation) => (
            <button key={conversation.id} type="button" className={conversation.id === activeId ? styles.activeConversation : styles.conversation} onClick={() => setActiveId(conversation.id)} aria-current={conversation.id === activeId ? "true" : undefined}>
              <span aria-hidden="true">◌</span><span>{conversation.title}</span>
            </button>
          ))}
          {conversations.length === 0 && <p className={styles.emptyHistory}>Suas conversas aparecerão aqui.</p>}
        </div>
        <div className={styles.sidebarFooter}>Um espaço para cuidar melhor das suas finanças.</div>
      </aside>
      <main className={styles.main}>
        <header className={styles.header}><div><span className={styles.status} /> Assistente SalValor</div><span className={styles.headerHint}>Conversas simuladas</span></header>
        <div className={styles.content}>
          {messages.length === 0 ? (
            <div className={styles.welcome}>
              <div className={styles.mark} aria-hidden="true">✦</div>
              <p className={styles.eyebrow}>ASSISTENTE SALVALOR</p>
              <h1>Como posso ajudar você hoje?</h1>
              <p>Converse sobre suas finanças e dê o próximo passo com mais clareza.</p>
              <div className={styles.suggestions}>{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)}>{suggestion}<span aria-hidden="true">↗</span></button>)}</div>
            </div>
          ) : (
            <div className={styles.messages} aria-live="polite">{messages.map((message) => <div key={message.id} className={message.role === "user" ? styles.userMessage : styles.assistantMessage}>{message.role !== "user" && <div className={styles.avatar} aria-hidden="true">✦</div>}<div><span className={styles.sender}>{message.role === "user" ? "Você" : "SalValor"}</span><p>{message.content}</p></div></div>)}<div ref={messagesEnd} /></div>
          )}
        </div>
        <div className={styles.composerWrap}><form className={styles.composer} onSubmit={submit}><label className={styles.srOnly} htmlFor="assistant-message">Sua mensagem</label><input id="assistant-message" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Pergunte sobre suas finanças..." autoComplete="off" /><button type="submit" disabled={!input.trim()} aria-label="Enviar mensagem">↑</button></form><p>Demonstração: respostas simuladas, sem acesso aos seus dados.</p></div>
      </main>
    </div>
  );
}
