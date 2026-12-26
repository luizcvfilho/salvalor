"use client";

import { type ReactNode, useEffect, useState } from "react";

export function OfflineGuard({ children }: { children: ReactNode }) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const disconnected = () => setOffline(true);
    const onWorkerMessage = (event: MessageEvent) => {
      if (event.source === navigator.serviceWorker.controller && event.data?.type === "salvalor-network-error") disconnected();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onWorkerMessage);
      navigator.serviceWorker.register("/service-worker.js").catch(() => {});
    }
    const reconnected = () => window.location.reload();
    if (!navigator.onLine) disconnected();
    window.addEventListener("offline", disconnected);
    window.addEventListener("online", reconnected);
    return () => {
      window.removeEventListener("offline", disconnected);
      window.removeEventListener("online", reconnected);
      navigator.serviceWorker?.removeEventListener("message", onWorkerMessage);
    };
  }, []);

  return <>
    {offline && <main className="offline-message" role="status">
      <h1>Não foi possível conectar ao SalValor</h1>
      <p>Verifique sua conexão e tente novamente para consultar ou atualizar seus dados financeiros.</p>
      <button type="button" onClick={() => window.location.reload()}>Tentar novamente</button>
    </main>}
    <div hidden={offline}>{children}</div>
  </>;
}
