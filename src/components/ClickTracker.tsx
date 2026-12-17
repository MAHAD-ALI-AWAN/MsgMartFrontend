"use client";

// Logs every click in the app for the owner's dashboard: the page, the part of the
// screen and the label of what was pressed. Never anything typed, and inside a
// private area (chats, messages, forms with personal details) only "(private)".
import { useEffect } from "react";
import { getAccessToken } from "@/lib/session";
import { apiFetch } from "@/lib/api-client";

const SEND_EVERY = 5000;
const MAX_QUEUE = 50;
const PRESSABLE = "button, a, [role=button], [role=tab], [role=radio], [role=checkbox], [role=menuitem], [role=option], summary, label, select, input[type=checkbox], input[type=radio], [data-track]";

interface Click {
  path: string;
  label: string;
  area: string;
  at: number;
}

/** What a person would call the thing they pressed. */
function labelOf(element: Element): string {
  const given = element.getAttribute("data-track") || element.getAttribute("aria-label") || element.getAttribute("title");
  if (given) return given;
  if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) {
    // The field's name, never its value.
    const label = element.labels?.[0];
    return `${element.type || "field"}: ${element.getAttribute("name") || (label && labelOf(label)) || "field"}`;
  }
  // A label's own words, without the field inside it (which may hold what was typed).
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll("input, textarea, select, [contenteditable]").forEach((field) => field.remove());
  return (copy.textContent ?? "").trim() || element.tagName.toLowerCase();
}

function clickOf(target: EventTarget | null): Click | null {
  if (!(target instanceof Element)) return null;
  // Only things made to be pressed: plain text (a message, an address) is never taken.
  const pressed = target.closest(PRESSABLE);
  if (!pressed) return null;
  const area = pressed.closest("[data-area]")?.getAttribute("data-area") ?? "";
  const hidden = pressed.closest("[data-private]");
  const label = hidden ? `(private) ${hidden.getAttribute("data-private") || ""}`.trim() : labelOf(pressed);
  return { path: location.pathname, label: label.replace(/\s+/g, " ").slice(0, 100), area, at: Date.now() };
}

export function ClickTracker() {
  useEffect(() => {
    let queue: Click[] = [];
    const send = (leaving = false) => {
      if (!queue.length) return;
      const clicks = queue.slice(0, MAX_QUEUE);
      queue = queue.slice(MAX_QUEUE);
      const token = getAccessToken();
      void apiFetch("/api/track", {
        method: "POST",
        keepalive: leaving,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ clicks }),
      }).catch(() => undefined);
    };
    const onClick = (event: MouseEvent) => {
      const click = clickOf(event.target);
      if (click) queue.push(click);
      if (queue.length >= MAX_QUEUE) send();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") send(true);
    };
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("visibilitychange", onHide);
    const timer = window.setInterval(() => send(), SEND_EVERY);
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("visibilitychange", onHide);
      window.clearInterval(timer);
      send(true);
    };
  }, []);
  return null;
}
