"use client";
import { useRef, useState } from "react";
import { closedSheet, hasTouch, shareLink } from "@/utils/shareLink";
import type { Need } from "./finals";
import { canShowClass, cardCopy, finalHref, finalParams } from "./finalShare";

type Picture = { query: string; url: string; blob: Blob };

/** The Share button in Finals, and its window: the card, whether it names the class, and two ways to send it. */
export function ShareFinal({ need, letter, code }: { need: Need; letter: string; code: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const wanted = useRef("");
  const [withClass, setWithClass] = useState(false);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [status, setStatus] = useState<{ text: string; link?: string } | null>(null);
  const resultWith = (named: boolean) => ({ need, letter, code: named ? code : "" });
  const result = resultWith(withClass);
  const copy = cardCopy(result);
  // The picture on screen has to match the switch before it can be saved.
  const ready = picture?.query === `${finalParams(result)}&shape=tall` ? picture : null;

  /** Fetched once, ahead of the button, since phones only open the share sheet right after a tap. */
  async function draw(named: boolean) {
    const query = `${finalParams(resultWith(named))}&shape=tall`;
    wanted.current = query;
    setStatus(null);
    try {
      const response = await fetch(`/final/image?${query}`);
      if (!response.ok) throw new Error("No picture");
      const blob = await response.blob();
      if (wanted.current !== query) return; // They changed it while this one loaded.
      if (picture) URL.revokeObjectURL(picture.url);
      setPicture({ query, url: URL.createObjectURL(blob), blob });
    } catch {
      if (wanted.current === query) setStatus({ text: "Couldn’t make the picture. You can still share the link." });
    }
  }
  function open() {
    setWithClass(false);
    void draw(false);
    dialog.current?.showModal();
  }
  async function sendLink() {
    const url = new URL(finalHref(result), window.location.origin).toString();
    const sent = await shareLink({ title: "What I need on my final", text: `${copy.message} What do you need?`, url });
    if (sent === "copied") setStatus({ text: "Link copied. Paste it in a chat." });
    if (sent === "manual") setStatus({ text: "Copy this link", link: url });
  }
  async function savePicture() {
    if (!ready) return;
    const file = new File([ready.blob], "my-final.png", { type: "image/png" });
    if (hasTouch() && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (caught) { if (closedSheet(caught)) return; }
    }
    const link = document.createElement("a");
    link.href = ready.url;
    link.download = file.name;
    link.click();
    setStatus({ text: "Picture saved to your downloads." });
  }

  return <>
    <button type="button" className="button" onClick={open}>Share</button>
    <dialog ref={dialog} className="customize-dialog final-share" aria-labelledby="final-share-title">
      <div className="dialog-heading"><h2 id="final-share-title">Share your result</h2><button type="button" className="text-button" onClick={() => dialog.current?.close()}>Close</button></div>
      <div className="final-share-picture" aria-busy={!ready}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Drawn on the fly and already in memory. */}
        {ready && <img src={ready.url} width={1080} height={1350} alt={`Card: What I need on my final. ${copy.big} ${copy.mine}.`} />}
      </div>
      {canShowClass(code) && <label className="final-share-class">Show the class ({code})<input type="checkbox" role="switch" className="toggle" checked={withClass} onChange={(event) => { setWithClass(event.target.checked); void draw(event.target.checked); }} /></label>}
      <p>{withClass ? "Your grade isn’t on the card, but a classmate who knows what the final is worth could work it out." : "Your grade and what the final is worth aren’t on the card."}</p>
      <div className="final-share-actions">
        <button type="button" className="button" onClick={() => void savePicture()} disabled={!ready}>Save picture</button>
        <button type="button" className="button dark" onClick={() => void sendLink()}>Share link</button>
      </div>
      {status && (status.link
        ? <label className="final-share-link">{status.text}<input readOnly value={status.link} onFocus={(event) => event.target.select()} /></label>
        : <p role="status">{status.text}</p>)}
    </dialog>
  </>;
}
