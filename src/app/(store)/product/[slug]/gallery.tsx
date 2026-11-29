"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Icon } from "../../icons";

type Shot = { src: string; alt: string };

/** Swipe or tap a thumbnail to change photo; tap the photo to see it large. */
export function Gallery({ shots }: { shots: Shot[] }) {
  const strip = useRef<HTMLDivElement>(null);
  const zoom = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState(0);
  const [large, setLarge] = useState<Shot>();

  const show = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });

  return (
    <div className="gallery">
      <div className="strip-photos" ref={strip}
        onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {shots.map((s, i) => (
          <button type="button" className="tile" key={s.src} aria-label={`See larger: ${s.alt}`}
            onClick={() => { setLarge(s); zoom.current?.showModal(); }}>
            <Image src={s.src} alt={s.alt} fill sizes="(max-width: 820px) 100vw, 50vw"
              loading={i === 0 ? "eager" : undefined} fetchPriority={i === 0 ? "high" : undefined} />
          </button>
        ))}
      </div>
      {shots.length > 1 && (
        <div className="thumbs">
          {shots.map((s, i) => (
            <button type="button" className="tile" key={s.src} aria-label={`Photo ${i + 1} of ${shots.length}`}
              aria-current={i === current ? "true" : undefined} onClick={() => show(i)}>
              <Image src={s.src} alt="" fill sizes="72px" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={zoom} className="zoom" aria-label="Large photo" onClick={() => zoom.current?.close()}>
        {large && <Image src={large.src} alt={large.alt} fill sizes="100vw" />}
        <button type="button" className="close" aria-label="Close"><Icon name="plus" /></button>
      </dialog>
    </div>
  );
}
