"use client";

// Asks before any advertising or analytics tag loads, and lets the visitor change the answer.
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { choose, CONSENT_CHANGED, consent, start, tracking } from "@/lib/track";

const subscribe = (onChange: () => void) => {
  window.addEventListener(CONSENT_CHANGED, onChange);
  return () => window.removeEventListener(CONSENT_CHANGED, onChange);
};

export function Consent() {
  // "?" on the server: nothing is shown until the browser's own answer can be read
  const answer = useSyncExternalStore(subscribe, consent, () => "?");
  useEffect(() => {
    start(); // counts the page for a visitor who accepted earlier
  }, []);
  if (!tracking || answer) return null;
  return (
    <div className="consent" role="region" aria-label="Cookie choices">
      <p>May we use Google and Meta cookies to count visits and measure our ads? <Link href="/policies/privacy">What this means</Link></p>
      <div>
        <button type="button" className="btn outline" onClick={() => choose("no")}>Decline</button>
        <button type="button" className="btn outline" onClick={() => choose("yes")}>Accept</button>
      </div>
    </div>
  );
}

export const ConsentLink = () =>
  tracking ? <button type="button" className="consent-link" onClick={() => choose("")}>Cookie choices</button> : null;
