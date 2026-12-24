import { useEffect, useRef, type RefObject } from "react";
import { openPanel } from "@/lib/panels";

const LEAVE_ALONE = ["NAV", "SCRIPT", "STYLE", "LINK", "NEXT-ROUTE-ANNOUNCER"]; // NAV: the bottom bar stays in use

/**
 * While `isOpen`: Back and Escape call `onClose`, the focus goes to the panel, and what lies behind it
 * can't be reached with the keyboard. `bar` is an element outside the panel that belongs to it; `overNav` = it covers the bottom bar too.
 */
export function usePanel(
  isOpen: boolean,
  onClose: () => void,
  panel: RefObject<HTMLElement | null>,
  bar?: RefObject<HTMLElement | null>,
  overNav = false,
) {
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    const forget = openPanel(() => latestClose.current());
    const opener = document.activeElement;
    const behind: HTMLElement[] = [];
    for (let el = panel.current; el && el !== document.body; el = el.parentElement) {
      for (const other of Array.from(el.parentElement?.children ?? [])) {
        if (!(other instanceof HTMLElement) || other === el || other === bar?.current) continue;
        if ((LEAVE_ALONE.includes(other.tagName) && !(overNav && other.tagName === "NAV")) || other.inert) continue;
        other.inert = true;
        behind.push(other);
      }
    }
    panel.current?.focus({ preventScroll: true });
    return () => {
      forget();
      behind.forEach((el) => { el.inert = false; });
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen, panel, bar, overNav]);
}
