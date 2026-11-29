"use client";

import { useEffect, useRef } from "react";

/** Tells the hero where the mouse is, from -1 to 1, so its layers can move by different amounts (store.css). */
export function Depth() {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const hero = here.current?.parentElement;
    if (!hero || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const set = (x: number, y: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        hero.style.setProperty("--mx", x.toFixed(3));
        hero.style.setProperty("--my", y.toFixed(3));
      });
    };
    const move = (e: PointerEvent) => {
      const box = hero.getBoundingClientRect();
      set(((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1);
    };
    const rest = () => set(0, 0);
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", rest);
    return () => {
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", rest);
    };
  }, []);
  return <span ref={here} hidden />;
}
