"use client";

import { AssistantRuntimeProvider, useLocalRuntime } from "@assistant-ui/react";
import { createContext, useContext, useState, type ReactNode } from "react";

type Message = { id: string; role: "user" | "assistant"; content: string };
type Conversation = { id: string; title: string; messages: Message[] };
type AssistantState = { conversations: Conversation[]; activeId: string; setActiveId: (id: string) => void; messages: Message[]; sendMessage: (text: string) => void; newConversation: () => void; open: boolean; setOpen: (open: boolean) => void };
const Context = createContext<AssistantState | null>(null);
const initial: Conversation[] = [{ id: "welcome", title: "Nova conversa", messages: [] }, { id: "example", title: "Planejando uma meta", messages: [{ id: "example-1", role: "user", content: "Como posso começar a planejar uma meta financeira?" }, { id: "example-2", role: "assistant", content: "Resposta simulada: comece definindo o valor da meta, o prazo e quanto deseja reservar por mês." }] }];
const adapter = { async run() { return { content: [{ type: "text" as const, text: "Resposta simulada." }] }; } };
export function AssistantProvider({ children }: { children: ReactNode }) {
  const runtime = useLocalRuntime(adapter);
  const [conversations, setConversations] = useState(initial);
  const [activeId, setActiveId] = useState("welcome");
  const [open, setOpen] = useState(false);
  function newConversation() {
    const id = crypto.randomUUID();
    setConversations(current => [{ id, title: "Nova conversa", messages: [] }, ...current]);
    setActiveId(id);
  }
  function sendMessage(text: string) {
    const user: Message = { id: crypto.randomUUID(), role: "user", content: text };
    const reply: Message = { id: crypto.randomUUID(), role: "assistant", content: "Resposta simulada: o assistente ainda está em desenvolvimento e não tem acesso aos seus dados financeiros." };
    setConversations(current => current.map(item => item.id === activeId ? { ...item, title: item.messages.length ? item.title : text.slice(0, 40), messages: [...item.messages, user, reply] } : item));
  }
  return <AssistantRuntimeProvider runtime={runtime}><Context.Provider value={{ conversations, activeId, setActiveId, messages: conversations.find(item => item.id === activeId)?.messages ?? [], sendMessage, newConversation, open, setOpen }}>{children}</Context.Provider></AssistantRuntimeProvider>;
}
export function useAssistant() {
  const value = useContext(Context);
  if (!value) throw new Error("AssistantProvider is required");
  return value;
}
