// shown while the category loads; crawlers wait for the finished page (next.config.ts)
export default function Loading() {
  return (
    <main className="shop">
      <div className="wrap">
        <p role="status" className="note">Loading the kurtis…</p>
      </div>
    </main>
  );
}
