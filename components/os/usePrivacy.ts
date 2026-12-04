"use client";
import { useEffect } from "react";
import { useLocalPreference } from "../dashboard/useLocalPreference";
import type { WidgetId } from "../dashboard/widgets";
import { concealEvent, concealValue, hidePrivateKey, isFlag, isWidgetIds, privateKey } from "./privacy";

const none: WidgetId[] = [];

/** Which widgets are private, whether they're hidden right now, and the two switches. */
export function usePrivacy() {
  const [ids, setIds] = useLocalPreference(privateKey, none, isWidgetIds);
  const [hide, setHide] = useLocalPreference(hidePrivateKey, true, isFlag);
  // <html data-conceal> does the blurring, so it also covers the first paint (see privacyScript).
  useEffect(() => {
    const value = concealValue(ids, hide);
    if (value) document.documentElement.dataset.conceal = value;
    else delete document.documentElement.dataset.conceal;
  }, [ids, hide]);
  function setPrivate(id: WidgetId, on: boolean) {
    setIds(on ? [...ids.filter((item) => item !== id), id] : ids.filter((item) => item !== id));
  }
  function setHidden(next: boolean) {
    setHide(next);
    if (next) window.dispatchEvent(new Event(concealEvent));
  }
  return { privateIds: ids, hide, setPrivate, setHidden, isConcealed: (id: WidgetId) => hide && ids.includes(id) };
}
