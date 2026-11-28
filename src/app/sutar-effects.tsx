"use client";

import { useEffect } from "react";

// Motion from the original template: hero entrance and parallax, scroll reveals,
// lookbook wipe, drifting images and the progress bar.
export function SutarEffects() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
    const $ = (s: string) => document.querySelector<HTMLElement>(s);
    const stop = new AbortController();
    const timers: number[] = [];

    ["h1", "hm", "h2", "h3"].forEach((id, i) => {
      const el = document.getElementById(id);
      if (reduced) el?.classList.add("on");
      else timers.push(window.setTimeout(() => el?.classList.add("on"), 120 + i * 140));
    });

    /* reveals */
    const pending = new Set(all(".rv"));
    const show = (el: Element) => {
      el.classList.add("in");
      pending.delete(el as HTMLElement);
      io.unobserve(el);
    };
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting || e.boundingClientRect.top < 0) show(e.target); }),
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    [...pending].forEach((el, i) => {
      el.style.transitionDelay = `${(i % 4) * 70}ms`;
      io.observe(el);
    });

    /* one frame-throttled scroll handler */
    const bar = document.createElement("i");
    if (!reduced) {
      bar.id = "prog";
      $("nav")?.appendChild(bar);
    }
    const speeds = all("[data-speed]");
    const scrubs = all("[data-scrub]");
    const pass = () => {
      pending.forEach((el) => { if (el.getBoundingClientRect().top < innerHeight * 0.94) show(el); });
      if (reduced) return;
      const y = scrollY;
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? y / h : 0})`;

      if (y < innerHeight * 1.2) {
        const model = $("#hm");
        const word = $("#hero .word.back");
        if (model) model.style.transform = `translateY(${y * -0.06}px) scale(${1 + y * 0.00006})`;
        if (word) word.style.transform = `translateY(${y * 0.14}px)`;
      }
      const season = $("#seasonImg");
      if (season?.parentElement) {
        const r = season.parentElement.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight)
          season.style.transform = `scale(1.12) translateY(${(r.top / innerHeight) * -26}px)`;
      }
      for (const el of speeds) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > innerHeight + 200) continue;
        const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        el.style.transform = `translate3d(0, ${c * -Number(el.dataset.speed) * 100}px, 0)`;
      }
      for (const el of scrubs) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const p = Math.max(0, Math.min(1, 1 - (r.top - innerHeight * 0.25) / (innerHeight * 0.6)));
        el.style.setProperty("--p", p.toFixed(3));
      }
    };
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (!stop.signal.aborted) pass();
      });
    };
    addEventListener("scroll", onScroll, { passive: true, signal: stop.signal });
    addEventListener("resize", onScroll, { signal: stop.signal });
    pass();

    return () => {
      stop.abort();
      timers.forEach(clearTimeout);
      io.disconnect();
      bar.remove();
    };
  }, []);

  return null;
}
