// shown while the guide loads; crawlers wait for the finished page (next.config.ts)
export default function Loading() {
  return (
    <main className="doc">
      <div className="wrap">
        <p role="status" className="note">Loading the guide…</p>
      </div>
    </main>
  );
}
