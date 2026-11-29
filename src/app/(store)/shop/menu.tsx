"use client";

import { useEffect, useRef } from "react";

/**
 * One filter's drop-down. The shared `name` lets only one stay open; it closes on a choice,
 * on Escape, and when a press or the keyboard goes elsewhere.
 */
export function Menu({ label, value, chosen, layout, children }: {
  label: string; value?: React.ReactNode; chosen: boolean; layout: "sizes" | "pairs" | "list"; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = ref.current!;
    const close = (refocus: boolean) => {
      if (!menu.open) return;
      menu.open = false;
      if (refocus) menu.querySelector("summary")!.focus();
    };
    const elsewhere = (e: Event) => { if (!menu.contains(e.target as Node)) close(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") close(menu.contains(document.activeElement)); };
    const pick = (e: Event) => { if ((e.target as Element).closest("a")) close(true); };
    document.addEventListener("pointerdown", elsewhere);
    document.addEventListener("focusin", elsewhere);
    document.addEventListener("keydown", escape);
    menu.addEventListener("click", pick);
    return () => {
      document.removeEventListener("pointerdown", elsewhere);
      document.removeEventListener("focusin", elsewhere);
      document.removeEventListener("keydown", escape);
      menu.removeEventListener("click", pick);
    };
  }, []);

  return (
    <details ref={ref} name="refine" className="menu">
      <summary data-chosen={chosen || undefined}>
        <span>{label}</span>
        {value && <b>{value}</b>}
      </summary>
      <div className="menu-panel" data-layout={layout} role="group" aria-label={label}>{children}</div>
    </details>
  );
}
