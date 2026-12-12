import type { CSSProperties } from "react";

/** One shimmering placeholder block. Size it with width / height (or a class); the loading screens put these where the real content will be. */
export function Sk({ w, h = 16, r, className = "" }: { w?: number | string; h?: number | string; r?: number | string; className?: string }) {
  const style: CSSProperties = { width: w, height: h, borderRadius: r };
  return <span aria-hidden="true" className={`sk ${className}`} style={style} />;
}

/** Wraps a loading screen: tells screen readers once, and fades the placeholders in. */
export function Loading({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={`sk-in ${className}`}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

/** A grid of kurti-card placeholders, as on the shop and category pages. */
export function CardsSk({ n = 8 }: { n?: number }) {
  return (
    <div className="cards">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card">
          <Sk className="block aspect-[3/4]" h="auto" r={14} w="100%" />
          <div className="meta grid justify-items-center gap-2"><Sk w="70%" h={18} /><Sk w="30%" h={16} /></div>
        </div>
      ))}
    </div>
  );
}
