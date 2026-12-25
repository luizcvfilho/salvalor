"use client";

import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Button from "@mui/material/Button";
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";

function formValues(content: HTMLDivElement | null) {
  if (!content?.querySelector("form")) return null;
  const controls = content.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("form input, form select, form textarea");
  return JSON.stringify(Array.from(controls, control => {
    if (control instanceof HTMLInputElement && (control.type === "checkbox" || control.type === "radio")) {
      return [control.type, control.value, control.checked];
    }
    if (control instanceof HTMLSelectElement && control.multiple) {
      return ["select-multiple", Array.from(control.selectedOptions, option => option.value)];
    }
    return [control.tagName, control.value];
  }));
}

export function CatalogDialog({ title, onClose, children, mobileFullscreen, guardChanges = false, pending = false }: {
  title: string;
  onClose: () => void;
  children: ReactNode | ((requestClose: () => void, requestAction: (action: () => void) => void) => ReactNode);
  mobileFullscreen?: boolean;
  guardChanges?: boolean;
  pending?: boolean;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const initialValues = useRef<string | null>(null);
  const lastValues = useRef<string | null>(null);
  const titleRef = useRef<HTMLElement>(null);
  const previousTitle = useRef(title);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [continuingAction, setContinuingAction] = useState(false);
  const confirmAction = useRef<() => void>(onClose);

  const attachContent = useCallback((content: HTMLDivElement | null) => {
    contentRef.current = content;
    if (content && initialValues.current === null) {
      initialValues.current = formValues(content);
      lastValues.current = initialValues.current;
    }
  }, []);

  useLayoutEffect(() => {
    if (previousTitle.current !== title) {
      previousTitle.current = title;
      titleRef.current?.focus();
    }
  }, [title]);

  function requestAction(action: () => void, isClosing = false) {
    if (pending || contentRef.current?.querySelector('form[aria-busy="true"]')) return;
    const currentValues = formValues(contentRef.current) ?? lastValues.current;
    if (guardChanges && initialValues.current !== null && currentValues !== null && initialValues.current !== currentValues) {
      confirmAction.current = action;
      setContinuingAction(!isClosing);
      setConfirmDiscard(true);
      return;
    }
    action();
  }

  function requestClose() {
    requestAction(onClose, true);
  }

  return <><Dialog open fullWidth maxWidth="sm" onClose={requestClose} aria-labelledby="catalog-dialog-title"
    slotProps={{ paper: { sx: {
      bgcolor: "var(--surface)", color: "var(--text-primary)", borderRadius: "var(--radius-card)", m: { xs: 2, sm: 4 },
      ...(mobileFullscreen && { "@media (max-width: 600px)": { m: 0, width: "100%", height: "100%", maxHeight: "none", maxWidth: "none", borderRadius: 0 } }),
    } } }}>
    <DialogTitle id="catalog-dialog-title" ref={titleRef} tabIndex={-1}>{title}</DialogTitle>
    <DialogContent dividers ref={attachContent} onClickCapture={() => { lastValues.current = formValues(contentRef.current) ?? lastValues.current; }}
      onChangeCapture={() => { lastValues.current = formValues(contentRef.current) ?? lastValues.current; }}>
      {typeof children === "function" ? children(requestClose, requestAction) : children}
    </DialogContent>
  </Dialog>
  <Dialog open={confirmDiscard} onClose={() => setConfirmDiscard(false)} aria-labelledby="discard-dialog-title" aria-describedby="discard-dialog-description"
    slotProps={{ paper: { sx: { bgcolor: "var(--panel-surface)", color: "var(--text-primary)", borderRadius: "var(--radius-card)" } } }}>
    <DialogTitle id="discard-dialog-title">Descartar alterações?</DialogTitle>
    <DialogContent>
      <p id="discard-dialog-description">{continuingAction ? "Ao continuar, as alterações não salvas serão descartadas e a ação será executada." : "As alterações que você fez ainda não foram salvas."}</p>
    </DialogContent>
    <DialogActions sx={{ flexWrap: "wrap", gap: 1, px: 3, pb: 2 }}>
      <Button color="secondary" variant="contained" onClick={() => setConfirmDiscard(false)}>Continuar editando</Button>
      <Button variant="outlined" sx={{ color: "var(--red)", borderColor: "var(--red)" }} onClick={() => { setConfirmDiscard(false); confirmAction.current(); }}>
        {continuingAction ? "Descartar e continuar" : "Descartar alterações"}
      </Button>
    </DialogActions>
  </Dialog></>;
}
