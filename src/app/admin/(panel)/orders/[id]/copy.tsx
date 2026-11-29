"use client";

import { useState } from "react";

export function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState("");
  return (
    <button type="button" className="ghost justify-self-start" onClick={() =>
      navigator.clipboard.writeText(text).then(
        () => setDone("Copied"),
        () => setDone("Could not copy. Select the text instead."),
      )}>
      <span role="status">{done || label}</span>
    </button>
  );
}
