"use client";
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from "react";
import { Icon } from "@/components/dashboard/Icon";

const CloseSheet = createContext(() => {});
/** Closes the window it's used in, and hands focus back to what opened it. */
export const useCloseSheet = () => useContext(CloseSheet);

/** A window like the one assignments open in. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    element.querySelector<HTMLInputElement>("[data-first]")?.focus();
  }, []);
  const close = useCallback(() => dialog.current?.close(), []);
  return <dialog ref={dialog} className="customize-dialog assignment-sheet" aria-labelledby="calendar-sheet-title" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-heading"><h2 id="calendar-sheet-title">{title}</h2><button type="button" className="icon-button" aria-label="Close" onClick={close}><Icon name="close" /></button></div>
    <CloseSheet value={close}>{children}</CloseSheet>
  </dialog>;
}
