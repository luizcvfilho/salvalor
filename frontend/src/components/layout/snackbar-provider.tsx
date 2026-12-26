"use client";

import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import useMediaQuery from "@mui/material/useMediaQuery";
import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from "react";

type NoticeOptions = { content?: (dismiss: () => void) => ReactNode };
const SnackbarContext = createContext<((message: string, options?: NoticeOptions) => void) | null>(null);

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const sequence = useRef(0);
  const [notice, setNotice] = useState<{ id: number; message: string; content?: NoticeOptions["content"] }>();
  const notify = useCallback((message: string, options?: NoticeOptions) => setNotice({ id: ++sequence.current, message, content: options?.content }), []);
  const dismiss = () => setNotice(current => current?.id === notice?.id ? undefined : current);

  return <SnackbarContext.Provider value={notify}>
    {children}
    <div className="sr-only" role="status" aria-atomic="true"><span key={notice?.id}>{notice?.message}</span></div>
    {notice && <Snackbar key={notice.id} open message={notice.content ? notice.content(dismiss) : <span aria-hidden="true">{notice.message}</span>}
      autoHideDuration={notice.content ? null : 5000} transitionDuration={reduceMotion ? 0 : undefined}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      onClose={(_, reason) => { if (reason !== "clickaway") dismiss(); }}
      action={<Button onClick={dismiss} color="inherit" aria-label="Fechar notificação">Fechar</Button>}
      sx={{ "@media (max-width: 760px)": { bottom: "calc(76px + env(safe-area-inset-bottom))" } }}
      slotProps={{ content: { role: "group", sx: { bgcolor: "var(--green-soft)", color: "var(--ink)",
        border: "1px solid var(--green-border)" } } }} />}
  </SnackbarContext.Provider>;
}

export function useSnackbar() {
  const notify = useContext(SnackbarContext);
  if (!notify) throw new Error("A snackbar provider is required.");
  return notify;
}
