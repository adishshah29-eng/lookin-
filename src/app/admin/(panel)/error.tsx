"use client";

export default function AdminError({ retry }: { retry: () => void }) {
  return (
    <section className="card grid gap-3" role="alert">
      <h1>Something went wrong</h1>
      <p className="hint">The page couldn’t load. Check your connection and try again.</p>
      <button type="button" className="button justify-self-start" onClick={() => retry()}>Try again</button>
    </section>
  );
}
